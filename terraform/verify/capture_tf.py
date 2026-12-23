#!/usr/bin/env python3
"""Record what a real Terraform does on a small data lake, for the Terraform course.

Every scenario runs the files of verify/project in a scratch folder of its own, with an emulator of its own. The emulator is moto, a program that answers like
a part of the AWS API on this computer. Terraform and the AWS provider are the real ones. Nothing runs on AWS, and no account or key is needed.

What differs from run to run is replaced in what the programs print: ids, times, the port of the emulator, the scratch folder and the passwords.

Usage:   python terraform/verify/capture_tf.py [--terraform PATH] [--mirror DIR] [--cache DIR] [--out terraform/js/real.js]
Needs:   pip install -r terraform/verify/requirements.txt and Terraform 1.11 or newer.
         Terraform downloads the two providers from the registry at the first run. --mirror reads them from a folder instead, for a computer without the registry.
"""
import argparse
import concurrent.futures
import datetime
import importlib.metadata as md
import io
import json
import os
import pathlib
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import zipfile

import boto3
from botocore.config import Config

HERE = pathlib.Path(__file__).resolve().parent
PROJECT = HERE / 'project'
SHOWN_PORT = '5000'                      # the port that the files of the course show. Each scenario runs on a free one.
REGION = 'eu-west-2'
R = {'meta': {}, 'files': {}, 'text': {}, 'tables': {}, 'counts': {}, 'plans': {}}
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')

ap = argparse.ArgumentParser()
ap.add_argument('--terraform', default=os.environ.get('TERRAFORM') or shutil.which('terraform'))
ap.add_argument('--mirror')
ap.add_argument('--cache')
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
args = ap.parse_args()
if not args.terraform:
    sys.exit('No terraform found. Put it on PATH or pass --terraform PATH.')

BASE = pathlib.Path(tempfile.mkdtemp(prefix='tf-record-')).resolve()
CACHE = pathlib.Path(args.cache).resolve() if args.cache else BASE / 'plugin-cache'
CACHE.mkdir(parents=True, exist_ok=True)


def rc_file(name, mirror):
    text = 'disable_checkpoint = true\n'
    if mirror:
        text += 'provider_installation {\n  filesystem_mirror {\n    path = "%s"\n  }\n}\n' % pathlib.Path(mirror).resolve()
    path = BASE / name
    path.write_text(text)
    return path


RC = rc_file('terraformrc', args.mirror)
LOCK = []                               # the lock file of the first init. Every later scenario starts with it, so no init rewrites the shared cache.


class Lab:
    """One scenario: a scratch folder, an emulator of its own, and Terraform run inside the folder."""

    def __init__(self, name, cache=True):
        self.dir = BASE / name
        self.dir.mkdir()
        self.cache = cache
        if cache and LOCK:
            (self.dir / '.terraform.lock.hcl').write_text(LOCK[0])
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            self.port = s.getsockname()[1]
        self.moto = subprocess.Popen([sys.executable, '-m', 'moto.server', '-H', '127.0.0.1', '-p', str(self.port)],
                                     cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(150):
            try:
                socket.create_connection(('127.0.0.1', self.port), timeout=1).close()
                break
            except OSError:
                time.sleep(0.2)
        else:
            raise RuntimeError('the emulator did not start')

    def env(self):
        e = {'PATH': '%s:/usr/bin:/bin' % pathlib.Path(args.terraform).resolve().parent, 'HOME': str(self.dir), 'TF_CLI_CONFIG_FILE': str(RC),
             'TF_IN_AUTOMATION': '1', 'CHECKPOINT_DISABLE': '1', 'TF_INPUT': '0', 'TZ': 'UTC', 'AWS_EC2_METADATA_DISABLED': 'true', 'NO_PROXY': '127.0.0.1,localhost'}
        if self.cache:
            e['TF_PLUGIN_CACHE_DIR'] = str(CACHE)
        return e

    def local(self, text):
        """A project file as it runs here: the shown port replaced by the port of this emulator."""
        return text.replace('127.0.0.1:' + SHOWN_PORT, '127.0.0.1:%d' % self.port)

    def put(self, name, to=None, change=()):
        text = (PROJECT / name).read_text()
        for old, new in change:
            assert old in text, '%r is not in %s' % (old, name)
            text = text.replace(old, new)
        path = self.dir / (to or name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(self.local(text))

    def rm(self, name):
        (self.dir / name).unlink()

    def clean(self, out):
        out = out.replace('127.0.0.1:%d' % self.port, '127.0.0.1:' + SHOWN_PORT).replace(str(self.dir), '.')
        out = re.sub(r'\n[^\n]*: Still (?:creating|destroying|modifying|reading)\.\.\. \[[^\]]*\]', '', out)
        out = re.sub(r'(complete) after \d+(?:m\d+)?s', r'\1', out)
        out = UUID.sub('<id>', out)
        out = re.sub(r'RequestID:\s+[A-Za-z0-9+/=_-]+', 'RequestID: <request id>', out)
        out = re.sub(r'HostID:\s+[A-Za-z0-9+/=_-]+', 'HostID: <host id>', out)
        out = re.sub(r'AROA[A-Z0-9]{8,}', 'AROA<id>', out)
        out = re.sub(r'(brewline/warehouse)-[A-Za-z0-9]{6}\b', r'\1-<suffix>', out)
        out = re.sub(r'terraform-[A-Za-z0-9]{20,}', 'terraform-<id>', out)
        out = re.sub(r'\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?: \+0000 UTC|Z|\+00:00)', '<time>', out)
        out = re.sub(r'(Who:\s+)\S+', r'\1<user@host>', out)
        out = re.sub(r'("Who":\s*")[^"]*"', r'\1<user@host>"', out)
        return '\n'.join(l.rstrip() for l in out.split('\n')).strip('\n')

    def tf(self, *cmd, code=0):
        r = subprocess.run([args.terraform] + list(cmd) + ([] if '-no-color' in cmd else ['-no-color']), cwd=self.dir, env=self.env(), capture_output=True, text=True, timeout=600)
        out = r.stdout + (('\n' + r.stderr) if r.stderr.strip() else '')
        assert r.returncode == code, 'terraform %s ended with %d, not %d:\n%s' % (' '.join(cmd), r.returncode, code, out[-2500:])
        return self.clean(out)

    def plan(self, *extra):
        """(what `terraform plan` printed, the plan as JSON trimmed to the fields that a gate reads, the path of the saved plan)."""
        text = self.tf('plan', '-out=saved.tfplan', *extra)
        r = subprocess.run([args.terraform, 'show', '-json', 'saved.tfplan'], cwd=self.dir, env=self.env(), capture_output=True, text=True, timeout=600)
        assert r.returncode == 0, r.stderr
        full = json.loads(r.stdout)
        keep = ('address', 'previous_address', 'module_address', 'mode', 'type', 'name', 'index', 'action_reason')
        changes = [dict({k: c[k] for k in keep if k in c}, change={'actions': c['change']['actions']}) for c in full.get('resource_changes', [])]
        return text, {'format_version': full['format_version'], 'resource_changes': changes}, self.dir / 'saved.tfplan'

    def client(self, service):
        return boto3.client(service, region_name=REGION, endpoint_url='http://127.0.0.1:%d' % self.port, aws_access_key_id='test', aws_secret_access_key='test',
                            config=Config(s3={'addressing_style': 'path'}, proxies={}))

    def bucket(self, name):
        self.client('s3').create_bucket(Bucket=name, CreateBucketConfiguration={'LocationConstraint': REGION})

    def state(self):
        return json.loads((self.dir / 'terraform.tfstate').read_text())

    def close(self):
        self.moto.kill()
        self.moto.wait()


def strings(v):
    """Every string inside a parsed JSON value."""
    if isinstance(v, str):
        yield v
    elif isinstance(v, (dict, list)):
        for x in (v.values() if isinstance(v, dict) else v):
            yield from strings(x)


def T(key, text):
    R['text'][key] = text.strip('\n')


def quiet(text):
    """A plan without the lines that only say what Terraform read."""
    return '\n'.join(l for l in text.split('\n') if not re.search(r': (?:Refreshing state|Reading|Read complete)|^data\..*: ', l)).strip('\n')


def summary(plan):
    """The resources that a plan would touch, as (address, actions)."""
    return [[c['address'], '/'.join(c['change']['actions'])] for c in plan['resource_changes'] if c['change']['actions'] not in (['no-op'], ['read']) or 'previous_address' in c]


def totals(text):
    m = re.search(r'^Plan: (?:(\d+) to import, )?(\d+) to add, (\d+) to change, (\d+) to destroy', text, re.M)
    if m:
        return {'import': int(m.group(1) or 0), 'add': int(m.group(2)), 'change': int(m.group(3)), 'destroy': int(m.group(4))}
    assert 'No changes.' in text or 'Error' in text or '0 to destroy' in text or 'has moved to' in text, 'no plan line in %r' % text[-400:]
    return {'import': 0, 'add': 0, 'change': 0, 'destroy': 0}


def case(key, lab, extra=(), code=0):
    """One change of the plan lab: what the plan printed, what it would touch, and the plan for the gate of the coding round."""
    if code:
        text = quiet(lab.tf('plan', *extra, code=code))
        R['counts']['case.' + key] = {'error': True, 'touched': [], 'totals': {'import': 0, 'add': 0, 'change': 0, 'destroy': 0}}
    else:
        raw, plan, _ = lab.plan(*extra)
        text = quiet(raw)
        R['plans'][key] = plan
        R['counts']['case.' + key] = {'error': False, 'touched': summary(plan), 'totals': totals(text)}
    T('case.' + key, text)


# ---- scenario 1: the first apply, then changes and drift on the same lake ---------------------------------------------------------------------------------
def first():
    lab = Lab('first', cache=False)
    try:
        lab.put('provider.tf')
        lab.put('lake.tf')
        T('init', lab.tf('init'))
        lock = (lab.dir / '.terraform.lock.hcl').read_text()
        T('lockfile', re.sub(r'(?m)(^    "(?:h1|zh):[^\n]*\n)(?:^    "(?:h1|zh):[^\n]*\n)+', r'\1    # ... more hashes\n', lock))
        lab.put('messy.tf')
        T('fmt', lab.tf('fmt', '-check', '-diff', 'messy.tf', code=3))
        lab.rm('messy.tf')
        lab.put('lake.tf', change=[('bucket = aws_s3_bucket.raw.id\n\n  versioning', 'bucket = aws_s3_bucket.rwa.id\n\n  versioning')])
        T('validate_bad', lab.tf('validate', code=1))
        lab.put('lake.tf')
        T('validate_ok', lab.tf('validate'))
        text, plan, _ = lab.plan()
        T('plan_first', text)
        R['plans']['first'] = plan
        R['counts']['first'] = dict(totals(text), lines=len(text.split('\n')))
        T('apply_first', lab.tf('apply', '-auto-approve'))
        T('plan_again', lab.tf('plan'))
        T('state_list', lab.tf('state', 'list'))
        T('state_show', lab.tf('state', 'show', 'aws_s3_bucket.raw'))
        st = lab.state()
        R['counts']['state'] = {'version': st['version'], 'resources': len(st['resources']), 'serial': st['serial']}

        lab.put('loader.tf')
        text, plan, _ = lab.plan()
        T('plan_loader', quiet(text))
        R['plans']['loader'] = plan
        R['counts']['loader'] = totals(text)
        T('apply_loader', lab.tf('apply', '-auto-approve'))

        # changes, each one planned from the same applied lake and then taken back
        lab.put('loader.tf', change=[('team = "data" }', 'team = "data-platform" }')])
        case('tag', lab)
        lab.put('loader.tf')
        rename = [('bucket = "brewline-raw"\n}', 'bucket = "brewline-raw-v2"\n}')]
        lab.put('lake.tf', change=rename)
        case('rename', lab)
        lab.put('lake.tf', change=[('bucket = "brewline-raw"\n}', 'bucket = "brewline-raw-v2"\n\n  lifecycle {\n    create_before_destroy = true\n  }\n}')])
        case('rename_cbd', lab)
        lab.put('lake.tf', change=[('bucket = "brewline-raw"\n}', 'bucket = "brewline-raw-v2"\n\n  lifecycle {\n    prevent_destroy = true\n  }\n}')])
        case('rename_guarded', lab, code=1)
        lab.put('lake.tf', change=[('resource "aws_glue_catalog_database" "lake" {\n  name = "brewline"\n}\n\n', '')])
        case('drop_db', lab)
        lab.put('removed.tf')
        case('forget', lab)
        lab.rm('removed.tf')
        lab.put('lake.tf')

        s3, glue = lab.client('s3'), lab.client('glue')
        s3.put_bucket_versioning(Bucket='brewline-raw', VersioningConfiguration={'Status': 'Suspended'})
        case('drift_versioning', lab)
        T('refresh_only', quiet(lab.tf('plan', '-refresh-only')))
        s3.put_bucket_versioning(Bucket='brewline-raw', VersioningConfiguration={'Status': 'Enabled'})
        glue.delete_database(Name='brewline')
        case('drift_deleted', lab)
        T('heal', quiet(lab.tf('apply', '-auto-approve')))
        T('heal_plan', quiet(lab.tf('plan')))

        lab.put('loader.tf', change=[('team = "data" }', 'team = "data-platform" }')])
        text, _, saved = lab.plan()
        T('apply_saved', lab.tf('apply', 'saved.tfplan'))
        r = subprocess.run([args.terraform, 'apply', '-no-color', 'saved.tfplan'], cwd=lab.dir, env=lab.env(), capture_output=True, text=True, timeout=600)
        assert r.returncode == 1, 'a saved plan applied twice should be refused'
        T('apply_stale', lab.clean(r.stdout + '\n' + r.stderr))
    finally:
        lab.close()


# ---- scenario 2: three ways to hand a password to AWS ------------------------------------------------------------------------------------------------------
def secrets():
    out = {}
    typed = 'Typed-Secret-4711-brewline'
    for way in ('generated', 'variable', 'writeonly'):
        lab = Lab('secret-' + way)
        try:
            lab.put('provider.tf')
            extra = ()
            if way == 'generated':
                lab.put('secret_old.tf', to='secret.tf')
            elif way == 'writeonly':
                lab.put('secret_new.tf', to='secret.tf')
            else:
                lab.put('secret_var.tf', to='secret.tf')
                extra = ('-var', 'warehouse_password=' + typed)
            lab.tf('init')
            screen = [quiet(lab.tf('plan', *extra)), lab.tf('apply', '-auto-approve', *extra)]
            T('secret_%s_plan' % way, screen[0])
            T('secret_%s_apply' % way, screen[1])
            stored = lab.client('secretsmanager').get_secret_value(SecretId='brewline/warehouse')['SecretString']
            state = (lab.dir / 'terraform.tfstate').read_text()
            _, _, saved = lab.plan(*extra)
            with zipfile.ZipFile(io.BytesIO(saved.read_bytes())) as z:
                plan_bytes = b''.join(z.read(n) for n in z.namelist())
            # Terraform writes <, > and & in JSON as \u003c and friends, so a search of the raw file can miss a password. Parse the file instead.
            as_go = json.dumps(stored)[1:-1].replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
            hits = sum(1 for v in strings(json.loads(state)) if stored in v)
            out[way] = {'length': len(stored), 'screen': any(stored in s for s in screen), 'state': hits > 0,
                        'saved_plan': stored.encode() in plan_bytes or as_go.encode() in plan_bytes, 'manager': len(stored) > 0, 'state_hits': hits}
            attrs = {}
            for res in json.loads(state)['resources']:
                if res['type'] in ('random_password', 'aws_secretsmanager_secret_version'):
                    a = res['instances'][0]['attributes']
                    attrs[res['type']] = {k: ('<the password, in plain text>' if a.get(k) == stored else a.get(k)) for k in ('result', 'secret_string', 'secret_string_wo', 'secret_string_wo_version') if k in a}
            T('secret_%s_state' % way, json.dumps(attrs, indent=2, sort_keys=True))
            if way == 'generated':
                printed = subprocess.run([args.terraform, 'output', '-raw', 'warehouse_password'], cwd=lab.dir, env=lab.env(), capture_output=True, text=True).stdout
                R['counts']['secret_output'] = {'prints_it': printed == stored}
                T('secret_output', lab.tf('output'))
        finally:
            lab.close()
    R['counts']['secrets'] = out


# ---- scenario 3: state in a bucket, and two people at once -------------------------------------------------------------------------------------------------
def remote():
    lab = Lab('remote')
    try:
        lab.put('provider.tf')
        lab.put('lake.tf')
        lab.tf('init')
        lab.tf('apply', '-auto-approve')
        lab.bucket('brewline-tfstate')
        s3 = lab.client('s3')
        lab.put('backend.tf')
        T('migrate', lab.tf('init', '-migrate-state', '-force-copy'))
        keys = lambda: sorted(o['Key'] for o in s3.list_objects_v2(Bucket='brewline-tfstate').get('Contents', []))
        R['counts']['remote'] = {'keys': keys(), 'local_bytes': (lab.dir / 'terraform.tfstate').stat().st_size}

        def start_apply():
            p = subprocess.Popen([args.terraform, 'apply', '-auto-approve', '-no-color'], cwd=lab.dir, env=lab.env(), stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 text=True, start_new_session=True)
            seen = ''
            for line in p.stdout:                    # wait until the slow step runs, so that the lock is certainly held
                seen += line
                if 'terraform_data.slow (local-exec): Executing' in line or 'terraform_data.slow: Provisioning with' in line:
                    return p, seen
            raise RuntimeError('the slow apply ended early:\n' + seen[-2000:])

        lab.put('slow.tf')
        p, seen = start_apply()
        lock = s3.get_object(Bucket='brewline-tfstate', Key='lake/terraform.tfstate.tflock')['Body'].read().decode()
        T('lock_object', lab.clean(json.dumps(json.loads(lock), indent=2)))
        R['counts']['remote']['keys_locked'] = keys()
        T('lock_error', quiet(lab.tf('plan', code=1)))
        rest = p.communicate()[0]
        assert p.returncode == 0, seen + rest
        T('lock_first_apply', lab.clean(seen + rest))
        R['counts']['remote']['keys_after'] = keys()

        # a runner is killed in the middle of an apply: the lock stays behind
        lab.put('slow.tf', change=[('resource "terraform_data" "slow" {\n', 'resource "terraform_data" "slow" {\n  triggers_replace = "again"\n')])
        p, _ = start_apply()
        os.killpg(p.pid, signal.SIGKILL)
        p.communicate()
        R['counts']['remote']['keys_killed'] = keys()
        lab.put('slow.tf', change=[('sleep 25', 'sleep 1')])
        stuck = subprocess.run([args.terraform, 'plan', '-no-color'], cwd=lab.dir, env=lab.env(), capture_output=True, text=True, timeout=300)
        assert stuck.returncode == 1, stuck.stdout
        T('stuck_error', quiet(lab.clean(stuck.stdout + '\n' + stuck.stderr)))
        lock_id = re.search(r'(?m)^\W*ID:\s+(\S+)', stuck.stderr).group(1)
        T('unlock', lab.tf('force-unlock', '-force', lock_id))
        R['counts']['remote']['keys_unlocked'] = keys()
        T('after_unlock', quiet(lab.tf('plan')))
    finally:
        lab.close()


# ---- scenario 4: count and for_each, when one item leaves the list -----------------------------------------------------------------------------------------
def layers(kind):
    lab = Lab('layers-' + kind)
    try:
        lab.put('provider.tf')
        lab.put('layers_%s.tf' % kind, to='layers.tf')
        lab.tf('init')
        lab.tf('apply', '-auto-approve')
        T('layers_%s_state' % kind, lab.tf('state', 'list'))
        for gone in ('raw', 'clean', 'mart'):
            left = [x for x in ('raw', 'clean', 'mart') if x != gone]
            case('%s_%s' % (kind, gone), lab, extra=('-var', 'layers=' + json.dumps(left)))
    finally:
        lab.close()


# ---- scenario 5: a new name in the code ----------------------------------------------------------------------------------------------------------------------
def moved():
    lab = Lab('moved')
    try:
        lab.put('provider.tf')
        lab.put('landing.tf')
        lab.tf('init')
        lab.tf('apply', '-auto-approve')
        lab.rm('landing.tf')
        lab.put('inbox.tf')
        case('rename_code', lab)
        lab.put('moved.tf')
        case('moved', lab)
    finally:
        lab.close()


# ---- scenario 6: a bucket that somebody made by hand -------------------------------------------------------------------------------------------------------
def adopt():
    lab = Lab('adopt')
    try:
        lab.bucket('brewline-legacy')
        lab.put('provider.tf')
        lab.put('import.tf')
        lab.tf('init')
        T('import_generate', quiet(lab.tf('plan', '-generate-config-out=generated.tf', code=1)))
        T('generated', lab.clean((lab.dir / 'generated.tf').read_text()))
        lab.rm('generated.tf')
        lab.put('legacy.tf')
        case('import', lab)
        T('import_apply', quiet(lab.tf('apply', '-auto-approve')))
        T('import_after', quiet(lab.tf('plan')))
    finally:
        lab.close()


# ---- scenario 7: a module, a validation and terraform test -----------------------------------------------------------------------------------------------
def modules():
    lab = Lab('modules')
    try:
        lab.put('provider.tf')
        lab.put('env.tf')
        lab.put('dataset.tf', to='modules/dataset/main.tf')
        lab.put('names.tftest.hcl', to='tests/names.tftest.hcl')
        T('init_modules', lab.tf('init'))
        T('test_pass', lab.tf('test'))
        lab.put('names.tftest.hcl', to='tests/names.tftest.hcl', change=[('"brewline-dev-raw"', '"brewline-raw-dev"')])
        T('test_fail', lab.tf('test', code=1))
        lab.put('names.tftest.hcl', to='tests/names.tftest.hcl')
        T('validation', lab.tf('plan', '-var', 'env=prd', code=1))
        T('apply_env', lab.tf('apply', '-auto-approve', '-var', 'env=dev'))
        T('state_modules', lab.tf('state', 'list'))
    finally:
        lab.close()


def main():
    for f in sorted(PROJECT.iterdir()):
        R['files'][f.name] = f.read_text()
    version = subprocess.run([args.terraform, 'version', '-json'], capture_output=True, text=True, env=dict(os.environ, CHECKPOINT_DISABLE='1'))
    R['meta'] = {'terraform': json.loads(version.stdout)['terraform_version'], 'moto': md.version('moto'), 'python': '%d.%d' % sys.version_info[:2],
                 'recorded_on': datetime.date.today().isoformat(),
                 'note': 'Recorded by terraform/verify/capture_tf.py with real Terraform and the real AWS provider against moto, an AWS emulator. Nothing ran on AWS.'}
    # the first scenario runs alone and fills the plugin cache: two inits must not write it at the same time
    warm = Lab('warm')
    warm.put('provider.tf')
    warm.tf('init')
    LOCK.append((warm.dir / '.terraform.lock.hcl').read_text())
    warm.close()
    first()
    jobs = [secrets, remote, lambda: layers('count'), lambda: layers('for_each'), moved, adopt, modules]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for f in [pool.submit(j) for j in jobs]:
            f.result()
    lock = (BASE / 'first' / '.terraform.lock.hcl').read_text()
    R['meta']['providers'] = dict(re.findall(r'provider "registry\.terraform\.io/hashicorp/(\w+)" \{\s+version\s+= "([^"]+)"', lock))
    R['meta']['providers'].update(dict(re.findall(r'hashicorp/(random) v([\d.]+)', R['text']['secret_generated_apply'])))
    out = pathlib.Path(args.out)
    out.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(R, indent=1, sort_keys=True, ensure_ascii=False) + ';\n')
    print('wrote %s: %d texts, %d plans' % (out, len(R['text']), len(R['plans'])))


try:
    main()
finally:
    shutil.rmtree(BASE, ignore_errors=True)
