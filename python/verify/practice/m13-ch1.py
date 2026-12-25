# ---- tests
defaults = {'api_url': ('https://api.brewline.example/orders', 'default'), 'batch_size': (1000, 'default'), 'dry_run': (False, 'default')}
file_text = 'api_url = "https://staging.brewline.example/orders"\nbatch_size = 500\n'
env = {'BREWLINE_BATCH_SIZE': '200', 'BREWLINE_API_TOKEN': 's3cr3t', 'HOME': '/home/sam'}
args = {'batch_size': 50, 'dry_run': True}
layer = {'config file': 'config file', 'file': 'config file', 'toml': 'config file', 'environment': 'environment', 'env': 'environment', 'command line': 'command line', 'args': 'command line', 'flags': 'command line', 'cli': 'command line', 'default': 'default', 'defaults': 'default'}


def tidy(config):
    """the settings in one order. The task does not say how to call a source, so 'env' and 'environment' are the same here."""
    if not isinstance(config, dict):
        return config
    return {k: (v[0], layer.get(str(v[1]).lower(), v[1])) if isinstance(v, (tuple, list)) and len(v) == 2 else v for k, v in sorted(config.items())}


staging = 'https://staging.brewline.example/orders'
case('nothing but the defaults', 'load_config()', lambda: tidy(you.load_config()), defaults, page=True, why='With no layer, every setting has its default, and the source is `default`.')
case('all three layers of this page', 'load_config(file_text, env, args)', lambda: tidy(you.load_config(file_text, env, args)), {'api_url': (staging, 'config file'), 'batch_size': (50, 'command line'), 'dry_run': (True, 'command line')}, page=True,
     why='A stronger layer wins: the file, then the environment, then the command line.', data={'file_text': file_text, 'env': env, 'args': args})
case('the file and the environment', 'load_config(file_text, env)', lambda: tidy(you.load_config(file_text, env)), {'api_url': (staging, 'config file'), 'batch_size': (200, 'environment'), 'dry_run': (False, 'default')}, page=True,
     why="A variable of the environment is always a text. `'200'` has to become the number 200, like the default.")
case('the environment says false', "load_config(env={'BREWLINE_DRY_RUN': 'false'})", lambda: tidy(you.load_config(env={'BREWLINE_DRY_RUN': 'false'})), {**defaults, 'dry_run': (False, 'environment')},
     why="`bool('false')` is True, because the text is not empty. Read the word: `1`, `true` and `yes` mean True.")
case('the environment says true', "load_config(env={'BREWLINE_DRY_RUN': 'true'})", lambda: tidy(you.load_config(env={'BREWLINE_DRY_RUN': 'true'})), {**defaults, 'dry_run': (True, 'environment')}, why='The word `true` turns it on.')
case('a setting that does not exist', "load_config(args={'batchsize': 5})", lambda: raised(lambda: you.load_config(args={'batchsize': 5})), Raises('KeyError'),
     why='`batchsize` is a typing mistake. If nobody says so, the job runs with 1000 and you look for the reason for an hour.')
case('the token in the environment', "load_config(env={'BREWLINE_API_TOKEN': 's3cr3t'})", lambda: tidy(you.load_config(env={'BREWLINE_API_TOKEN': 's3cr3t'})), defaults,
     why='The token is a secret. It must not land in a dict that somebody prints, and it is not an unknown setting either.')
# ---- right: One list of layers, from weak to strong
# ---- wrong: The file goes last, so that it can overrule everything
import tomllib

DEFAULTS = {"api_url": "https://api.brewline.example/orders", "batch_size": 1000, "dry_run": False}


def load_config(file_text=None, env=None, args=None):
    config = {key: (value, "default") for key, value in DEFAULTS.items()}
    from_env = {k.removeprefix("BREWLINE_").lower(): v for k, v in (env or {}).items()
                if k.startswith("BREWLINE_") and k != "BREWLINE_API_TOKEN"}
    for name, values in (("environment", from_env), ("command line", args or {}),
                         ("config file", tomllib.loads(file_text or ""))):
        for key, value in values.items():
            if key not in DEFAULTS:
                raise KeyError(key)
            if isinstance(DEFAULTS[key], bool):
                value = str(value).lower() in ("1", "true", "yes")
            config[key] = (type(DEFAULTS[key])(value), name)
    return config
# ---- wrong: Convert every value with the type of its default
import tomllib

DEFAULTS = {"api_url": "https://api.brewline.example/orders", "batch_size": 1000, "dry_run": False}


def load_config(file_text=None, env=None, args=None):
    config = {key: (value, "default") for key, value in DEFAULTS.items()}
    from_env = {k.removeprefix("BREWLINE_").lower(): v for k, v in (env or {}).items()
                if k.startswith("BREWLINE_") and k != "BREWLINE_API_TOKEN"}
    for name, values in (("config file", tomllib.loads(file_text or "")),
                         ("environment", from_env), ("command line", args or {})):
        for key, value in values.items():
            if key not in DEFAULTS:
                raise KeyError(key)
            config[key] = (type(DEFAULTS[key])(value), name)
    return config
# ---- mutant: no source for a default
(value, "default")
# =>
(value, None)
# ---- mutant: knows only 1
("1", "true", "yes")
# =>
("1",)
# ---- mutant: ignores a setting that it does not know
                raise KeyError(f"unknown setting {key!r} in the {name}")
# =>
                continue
# ---- mutant: reads the token
 and k != SECRET
# =>

