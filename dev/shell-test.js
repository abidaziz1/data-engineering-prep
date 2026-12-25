/* The practice shell against the real thing. Each line runs in the practice shell and in bash with the GNU tools (LC_ALL=C),
   on the same files. Output, exit code and what changed on disk have to match.
   Run: node dev/shell-test.js     (needs bash and the GNU tools, so Linux or WSL) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const S = require('../shared/js/shell.js');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };

const HOME = '/home/analyst';
const FILES = {
  'notes.txt': 'the first note\nThe second note, with a.dot and a star *\nthird: a+b (x) [y] a^b cost$\n',
  '.secret': 'hidden line\n',
  'logs/auth.log': 'Jan  5 02:00:01 web01 sshd[811]: Failed password for root from 203.0.113.50 port 40001 ssh2\nJan  5 02:00:04 web01 sshd[812]: Failed password for root from 203.0.113.50 port 40002 ssh2\nJan  5 02:00:09 web01 sshd[813]: Failed password for invalid user admin from 203.0.113.50 port 40003 ssh2\nJan  5 07:12:40 web01 sshd[901]: Failed password for amara from 192.0.2.31 port 51000 ssh2\nJan  5 07:12:52 web01 sshd[902]: Accepted password for amara from 192.0.2.31 port 51001 ssh2\nJan  5 08:01:00 web01 sshd[950]: Accepted publickey for deploy from 198.51.100.7 port 52000 ssh2\nJan  5 09:30:11 web01 sudo: deploy : TTY=pts/0 ; COMMAND=/usr/bin/systemctl restart shop\n',
  'logs/access.log': '192.0.2.31 - - [05/Jan/2026:07:13:00 +0000] "GET / HTTP/1.1" 200 5120\n203.0.113.9 - - [05/Jan/2026:07:14:00 +0000] "GET /admin HTTP/1.1" 404 196\n203.0.113.9 - - [05/Jan/2026:07:14:01 +0000] "GET /.env HTTP/1.1" 404 196\n198.51.100.7 - - [05/Jan/2026:07:20:00 +0000] "POST /login HTTP/1.1" 302 0\n203.0.113.9 - - [05/Jan/2026:07:21:00 +0000] "GET /backup.zip HTTP/1.1" 404 196\n',
  'logs/empty.log': '',
  'data/nums.txt': '10\n9\n-3\n2.5\n100\n9\nabc\n007\n 8\n\n',
  'data/words.txt': 'pear\nApple\nbanana\napple\nPear\nbanana\naab\ncherry\n',
  'data/t.csv': 'id,store,amount\n1003,Leeds,8.50\n1001,York,19.00\n1002,Leeds,8.50\n1005,York,120.00\n1004,Bath,3.25\n',
  'data/spaced.txt': 'b   20 x\na 3 y\nc    100 z\nd 3 a\n',
  'data/dups.txt': 'a\na\nb\nA\na\nc\nc\nc\n',
  'data/noeol.txt': 'two\none\nthree',
  'projects/app/config.env': 'user=shop\npassword=letmein-example\n',
  'projects/app/run.sh': { data: '#!/bin/sh\necho ok\n', mode: 0o755 },
  'projects/open.txt': { data: 'anyone may change me\n', mode: 0o666 },
  'projects/private.txt': { data: 'nobody may read me\n', mode: 0o000 },
  'projects/empty': null
};
const machineFiles = {};
for (const [k, v] of Object.entries(FILES)) machineFiles[HOME + '/' + k] = v;
const machine = () => S.machine({ user: 'analyst', home: HOME, files: machineFiles });

/* ---------- the real side ---------- */
const root = process.getuid && process.getuid() === 0, NOBODY = 65534;
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'shell-test-'));
if (root) fs.chmodSync(base, 0o755);
function build(dir, files) {
  const give = p => { if (root) fs.chownSync(p, NOBODY, NOBODY); };
  const mk = d => { if (!fs.existsSync(d)) { mk(path.dirname(d)); fs.mkdirSync(d); fs.chmodSync(d, 0o755); give(d); } };
  mk(dir);
  for (const [name, v] of Object.entries(files || FILES)) {
    const p = path.join(dir, name);
    if (v === null) { mk(p); continue; }
    mk(path.dirname(p));
    fs.writeFileSync(p, typeof v === 'string' ? v : v.data); fs.chmodSync(p, typeof v === 'string' ? 0o644 : v.mode); give(p);
  }
}
function tree(dir) {
  const out = {};
  (function walk(d, shown) {
    for (const k of fs.readdirSync(d).sort()) {
      const p = path.join(d, k), s = fs.statSync(p), q = shown + '/' + k, m = (s.mode & 0o7777).toString(8);
      if (s.isDirectory()) { out[q] = m + '/'; walk(p, q); } else out[q] = m + ' ' + (s.mode & 0o400 ? fs.readFileSync(p, 'utf8') : '?');
    }
  })(dir, HOME);
  return out;
}
let count = 0;
function real(line, files) {
  const home = path.join(base, 'r' + (++count));
  build(home, files);
  const r = spawnSync('bash', ['--norc', '--noprofile', '-c', 'umask 022\n' + line], { cwd: home, env: { PATH: '/usr/bin:/bin', LC_ALL: 'C', HOME: home }, encoding: 'utf8', uid: root ? NOBODY : undefined, gid: root ? NOBODY : undefined, timeout: 10000 });
  const clean = s => s.split(home).join(HOME).replace(/^bash: line \d+: /gm, 'bash: ');
  const out = { out: clean(r.stdout), err: clean(r.stderr), code: r.status, tree: tree(home) };
  fs.rmSync(home, { recursive: true, force: true });
  return out;
}

/* ---------- the lines. [line, how to compare] ---------- */
const sorted = s => s.split('\n').sort().join('\n');
const longList = s => s.split('\n').filter(l => !/^total /.test(l)).map(l => { const x = /^([-d][rwx-]{9})\S*\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\S+\s+\S+\s+(.*)$/.exec(l); return x ? x[1] + ' ' + (x[1][0] === 'd' ? '-' : x[2]) + ' ' + x[3] : l; }).join('\n');
const LINES = `
pwd
ls
ls -a
ls -1
ls -r
ls logs
ls data logs
ls notes.txt data/t.csv projects
ls data/*.txt
ls projects/*
ls *.txt
ls nope
ls nope notes.txt
ls -a projects/empty
cat notes.txt
cat -n notes.txt data/dups.txt
cat notes.txt data/words.txt
cat nope notes.txt
cat data
cat projects/private.txt
cat < notes.txt
cat notes.txt | cat -n
cat data/noeol.txt
cat data/noeol.txt data/dups.txt
cat < nope
head logs/auth.log
head -n 2 logs/auth.log
head -2 logs/auth.log
head -n2 logs/auth.log
head -n -2 data/nums.txt
head -n 1 notes.txt data/words.txt
head -n 2 data/noeol.txt
head nope
tail -n 2 logs/auth.log
tail -n +2 data/t.csv
tail -n 1 data/noeol.txt
tail -3 data/noeol.txt
tail -n 1 logs/auth.log logs/access.log
tail -n 0 notes.txt
tail nope
wc notes.txt
wc -l notes.txt
wc -c notes.txt
wc -l < notes.txt
wc < notes.txt
cat notes.txt | wc
cat notes.txt | wc -l
cat notes.txt | wc -w -c
wc notes.txt data/words.txt
wc -l logs/*.log
wc -w -c notes.txt
wc -l data/noeol.txt
wc logs/empty.log
wc nope notes.txt
grep Failed logs/auth.log
grep -c Failed logs/auth.log
grep -n Failed logs/auth.log
grep -i failed logs/auth.log
grep -v Failed logs/auth.log
grep -c -v Failed logs/auth.log
grep -o 'from [0-9.]*' logs/auth.log
grep -oE '[0-9]+(\\.[0-9]+){3}' logs/auth.log
grep -on 'port [0-9]*' logs/auth.log
grep -E 'Failed|Accepted' logs/auth.log
grep 'Failed\\|Accepted' logs/auth.log
grep -e Failed -e Accepted logs/auth.log
grep '^Jan  5 0[0-7]' logs/auth.log
grep 'ssh2$' logs/auth.log
grep -w root logs/auth.log
grep -w roo logs/auth.log
grep -w admin logs/access.log
grep '[[:digit:]]\\{3\\}$' logs/access.log
grep -E '" (404|302) ' logs/access.log
grep ' 404 ' logs/access.log
grep 'a+b' notes.txt
grep -E 'a+b' data/words.txt
grep -E 'a\\+b' notes.txt
grep '(x)' notes.txt
grep '\\[y\\]' notes.txt
grep 'a^b' notes.txt
grep 'cost$' notes.txt
grep '*' notes.txt
grep 'a.dot' notes.txt
grep -F 'a.d' notes.txt
grep -F '[y]' notes.txt
grep -i -c the notes.txt
grep -E '^(the|The)' notes.txt
grep '[^a-z]' data/words.txt
grep Failed logs/auth.log logs/access.log
grep -h Failed logs/auth.log logs/access.log
grep -H Failed logs/auth.log
grep -c . logs/auth.log logs/empty.log
grep -l Failed logs/*.log
grep zzz logs/auth.log
grep -c zzz logs/auth.log
grep -q Failed logs/auth.log && echo yes
grep -q zzz logs/auth.log || echo no
grep Failed nope
grep Failed data
grep root logs/auth.log nope
grep -s root nope
echo 'a$b' | grep 'a$b'
echo "cost$" | grep "cost$"
sort data/words.txt
sort -r data/words.txt
sort -f data/words.txt
sort -u data/words.txt
sort -fu data/words.txt
sort data/nums.txt
sort -n data/nums.txt
sort -rn data/nums.txt
sort -nr data/nums.txt
sort -u data/nums.txt
sort -nu data/nums.txt
sort data/noeol.txt
sort -t, -k2 data/t.csv
sort -t, -k3 -n data/t.csv
sort -t, -k3,3nr data/t.csv
sort -t , -k 2,2 -k 3,3n data/t.csv
sort -t, -k3,3n -u data/t.csv
sort -k2 data/spaced.txt
sort -k2n data/spaced.txt
sort -k 2,2 data/spaced.txt
sort -k2 -r data/spaced.txt
sort -n -k 2 data/spaced.txt
sort notes.txt data/dups.txt
sort nope
uniq data/dups.txt
uniq -c data/dups.txt
uniq -d data/dups.txt
uniq -u data/dups.txt
uniq -ci data/dups.txt
sort data/words.txt | uniq -c
sort data/words.txt | uniq -c | sort -rn
cut -d, -f1 data/t.csv
cut -d, -f1,3 data/t.csv
cut -d ',' -f 2- data/t.csv
cut -d, -f -2 data/t.csv
cut -d, -f3,1 data/t.csv
cut -f 1 data/t.csv
cut -d' ' -f1 logs/access.log
cut -d ' ' -f 6-8 logs/auth.log
cut -c1-5 notes.txt
cut -c 3 notes.txt
cut -d: -f2 notes.txt
cut -d: -f2 -s notes.txt
cut -d, data/t.csv
cut -f0 data/t.csv
echo a b c
echo -n x
echo 'a | b ; c > d'
echo "two  spaces"
echo a\\ b
echo *
echo data/*
echo data/*.csv
echo '*'
echo nomatch*
echo projects/*/*.env
echo data/[dn]*
echo data/?????.txt
echo ~
echo ~/logs
echo a$
echo one # a comment
echo -e 'a\\tb'
tr a-z A-Z < notes.txt
cat notes.txt | tr -d aeiou
echo 'a    b   c' | tr -s ' '
echo hello | tr lo xy
echo AbC | tr '[:upper:]' '[:lower:]'
echo a1b2 | tr -d '[:digit:]'
echo aaabbbccc | tr -s a-b
echo abc | tr abc x
find .
find . -type f
find . -type d
find . -name '*.log'
find . -iname '*.LOG'
find . -name '.*'
find . -type f -perm -o=w
find . -perm -002 -type f
find . -type f -perm 644
find . -type f -perm /111
find . -type f -perm -u=x
find . -empty
find projects -maxdepth 1
find . ! -name '*.txt' -type f
find data logs -type f -name '*s*'
find nope
chmod 600 projects/app/config.env
chmod o-w projects/open.txt
chmod go-rwx projects/app/config.env
chmod +x notes.txt
chmod a-x projects/app/run.sh
chmod u=rw,g=r,o= notes.txt
chmod -w projects/open.txt
chmod +w projects/private.txt
chmod 999 notes.txt
chmod 600 nope notes.txt
chmod 000 notes.txt; cat notes.txt
chmod 600 data/*.txt
chmod u+X projects data/t.csv
mkdir new
mkdir new/a/b
mkdir -p new/a/b
mkdir data
mkdir -p data
mkdir -p notes.txt/x
touch a b notes.txt
touch nope/x
echo hi > out.txt; cat out.txt
echo there >> notes.txt
cat notes.txt > copy.txt; wc -l copy.txt
sort data/words.txt > data/words.txt
grep x nope 2>/dev/null
cat nope 2> err.txt; cat err.txt
echo hidden > /dev/null
grep Failed logs/auth.log > failed.txt; wc -l < failed.txt
echo x > nope/y
echo x > data
cd logs && pwd && ls
cd nope || echo no
cd logs; cd ..; pwd
cd data/t.csv
cd data | pwd
cd ~/data; ls
cd logs; cd - ; pwd
cat nope | wc -l
grep Failed logs/auth.log | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn | head -n 3
grep ' 404 ' logs/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 1
tail -n +2 data/t.csv | cut -d, -f2 | sort | uniq -c
tail -n +2 data/t.csv | sort -t, -k3 -rn | head -n 3
nosuchcommand
cat notes.txt | nosuch | wc -l
grep -c Failed *
grep Failed *
cd logs; grep -c Failed *.log
cat logs/*.log | wc -l
grep -ic FAILED logs/auth.log
grep -in accepted logs/auth.log
grep -oc Failed logs/auth.log
grep -c '' logs/auth.log
grep -n '' data/noeol.txt
grep -v '^$' data/nums.txt
grep '^$' data/nums.txt
grep -E '^[0-9]+$' data/nums.txt
grep -E 'o{2}|r{2,}' data/words.txt
grep 'r\{2\}' data/words.txt
grep -oE '[a-z]+@?' data/words.txt
grep -E '(an)+a' data/words.txt
grep '\bthe\b' notes.txt
grep '\<The\>' notes.txt
grep "a\.dot" notes.txt
grep -- '-3' data/nums.txt
sort data/words.txt | uniq -d
sort -rfu data/words.txt
sort -t: -k2 notes.txt
echo "a;b|c" && echo 'd&&e' || echo f
grep -q zzz notes.txt && echo yes || echo no
echo one; echo two;
echo x >> new.txt; echo y >> new.txt; cat new.txt
cat notes.txt > notes.txt; cat notes.txt
echo '' | wc
printf_is_not_here
head -n 1 logs/*.log
tail -n 1 data/*.txt
wc -l data/*
ls -1 data/*.csv
cut -d, -f2 data/t.csv | sort -u | wc -l
cat data/t.csv | head -n 3 | tail -n 1 | cut -d, -f2 | tr a-z A-Z
echo "it's"
echo 'say "hi"'
echo \\$HOME
echo '$HOME' "cost$" a$
echo "back\\slash" back\\slash
ls data/nope*
cat ~/notes.txt
find . -name "*.txt" | sort | head -n 3
find . -type f | wc -l
`.split('\n').filter(Boolean);
const LONG = ['ls -l', 'ls -la data', 'ls -l projects/app/run.sh projects/open.txt', 'chmod 640 notes.txt; ls -l notes.txt'];
const ANY_ORDER = ['grep -r password projects', 'grep -rl password .', 'grep -rn a.dot .', 'grep -r Failed logs', 'grep -rc a logs'];

for (const line of LINES.concat(LONG, ANY_ORDER)) {
  const want = real(line), m = machine(), got = m.run(line);
  const anyOrder = /^find /.test(line) || ANY_ORDER.includes(line), long = LONG.includes(line);
  let a = got.out, b = want.out;
  if (anyOrder) { a = sorted(a); b = sorted(b); }
  if (long) { a = longList(a); b = longList(b); }
  ok(a === b, line + '\n   real  ' + JSON.stringify(b).slice(0, 400) + '\n   ours  ' + JSON.stringify(a).slice(0, 400));
  ok(got.code === want.code, line + ': exit code ' + got.code + ', real ' + want.code);
  /* the words of an error message, where the real tool says it the same way in every version */
  if (/nope|private|cat data$|mkdir|^nosuch|chmod 999|cut -[df]/.test(line) && !anyOrder) {
    const first = s => s.split('\n')[0].replace(/[‘’]/g, "'").replace(/\. Type help.*$/, '');
    const e = first(want.err), g = first(got.err);
    ok(!e === !g && (g === e || /^(cut|chmod):/.test(e) && g.slice(0, 20) === e.slice(0, 20) || /command not found/.test(e) && /command not found/.test(g)), line + ': error text\n   real  ' + e + '\n   ours  ' + g);
  }
  /* what is on disk afterwards */
  const snap = m.snapshot(), mine = {};
  for (const k of Object.keys(snap)) if (k.startsWith(HOME + '/')) mine[k] = snap[k].replace(/^([0-7]+) ([\s\S]*)$/, (x, mode, data) => mode + ' ' + (parseInt(mode, 8) & 0o400 ? data : '?'));
  const diff = Object.keys(Object.assign({}, mine, want.tree)).filter(k => mine[k] !== want.tree[k]);
  ok(!diff.length, line + ': files differ: ' + diff.slice(0, 3).map(k => k + ' real ' + JSON.stringify(want.tree[k]) + ' ours ' + JSON.stringify(mine[k])).join('; '));
}
/* the jobs of the practice terminal: what each shown command prints has to be what bash prints, on both days */
const TERM = (global.window = global, require('../desk/data.js'), require('../terminal/jobs.js'));
for (const job of TERM.jobs) {
  for (const w of [TERM.world(), TERM.other(job)].filter(Boolean)) {
    const files = {}; for (const [k, v] of Object.entries(w.files)) files[k.slice(TERM.HOME.length + 1)] = v;
    const want = real(job.answer, files), m = TERM.machine(S, w), got = m.run(job.answer);
    const any = /^(find|grep -r)/.test(job.answer), a = any ? sorted(got.out) : got.out, b = any ? sorted(want.out) : want.out;
    ok(a === b && got.code === want.code, 'job ' + job.id + ': ' + job.answer + '\n   real  ' + JSON.stringify(b).slice(0, 300) + '\n   ours  ' + JSON.stringify(a).slice(0, 300));
    ok(job.accept(want.out.replace(/\n$/, '\n'), w.facts, m), 'job ' + job.id + ': what real bash prints is accepted');
  }
}
fs.rmSync(base, { recursive: true, force: true });

{   /* on the screen, ls puts names side by side, and into a pipe or a file it puts one on a line */
  const m = machine();
  ok(m.run('ls logs', { screen: true }).out === 'access.log  auth.log  empty.log\n', 'ls on the screen is in columns');
  ok(m.run('ls logs | cat', { screen: true }).out === 'access.log\nauth.log\nempty.log\n', 'ls into a pipe is one on a line');
  ok(m.run('ls logs > l; cat l', { screen: true }).out === 'access.log\nauth.log\nempty.log\n', 'and so is ls into a file');
}
/* ---------- things with no real twin: what the shell does not do, and says so ---------- */
for (const line of ['echo $HOME', 'echo "$x"', 'echo `ls`', '(ls)', 'sleep 1 &', 'ls >& x', "echo 'open", '| ls', 'ls |', 'ls >', 'ls &&', 'ls --all', 'grep -P x notes.txt', 'rm notes.txt', 'sudo ls', 'find . -delete', 'cat', 'sort', 'tr a b']) {
  const r = machine().run(line);
  ok(r.code !== 0 && r.err && !r.out, line + ' is refused with a reason (got ' + JSON.stringify(r) + ')');
}
ok(/help/.test(machine().run('rm notes.txt').err), 'an unknown command points to help');
ok(machine().run('help').out.split('\n').length > S.COMMANDS.length, 'help lists the commands');
for (const [c] of S.COMMANDS) ok(!/command not found/.test(machine().run(c === 'help' ? 'help' : c + ' x').err), c + ' is in the list and exists');
for (const c of ['constructor', '__proto__', 'hasOwnProperty', 'toString']) ok(machine().run(c).code === 127 && machine().run('cat ' + c).code === 1 && machine().run('cd ' + c).code === 1, c + ' is just a word');
{
  const m = machine();
  ok(m.run('echo ' + 'x'.repeat(5000)).out.length <= 2001, 'a long line is cut');
  for (let i = 0; i < 25; i++) m.run('cat notes.txt notes.txt > t; cat t t > notes.txt');
  ok(m.stat(HOME + '/notes.txt').data.length <= 250000, 'a file cannot grow without end');
}
console.log(n + ' checks, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
