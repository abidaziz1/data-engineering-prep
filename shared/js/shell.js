/* A small practice shell that runs inside the page. It knows a few commands and behaves like bash with the GNU tools,
   sorting the way LC_ALL=C does. It works on pretend files in memory and cannot touch your computer.
   dev/shell-test.js runs the same lines in real bash and compares what comes out.
     var m = SHELL.machine({ user, home, files: { '/path': 'text' | { data, mode } | null for an empty folder } });
     m.run('grep -c Failed auth.log')  ->  { out, err, code }        m.cwd        m.stat(path) */
(function (root) {
  'use strict';
  var S = (root.SHELL = root.SHELL || {}), MAX = 100000;
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function Fail(msg, code) { this.msg = msg; this.code = code === undefined ? 1 : code; }

  S.COMMANDS = [['pwd', 'say which folder you are in'], ['cd', 'go to another folder'], ['ls', 'list files. -a hidden ones too, -l with permissions'], ['cat', 'show a file. -n numbers the lines'],
    ['head', 'the first lines. -n 5'], ['tail', 'the last lines. -n 5, or -n +2 to skip the first line'], ['wc', 'count lines (-l), words (-w) or characters (-c)'],
    ['grep', 'keep the lines that match. -i -v -c -n -o -E -r -l -w'], ['sort', 'sort lines. -n by number, -r reversed, -u once each, -t , -k 2'], ['uniq', 'merge repeated neighbours. -c count, -d only repeated'],
    ['cut', 'keep parts of each line. -d , -f 1,3'], ['tr', 'swap (a-z A-Z), delete (-d) or squeeze (-s) characters'], ['find', 'find files. -name, -type, -perm, -empty'], ['chmod', 'change who may read, write or run a file'],
    ['mkdir', 'make a folder'], ['touch', 'make an empty file'], ['echo', 'print the words'], ['help', 'show this list']];

  /* ---------- reading the line ---------- */
  function variable(c) { return c !== undefined && /[A-Za-z0-9_{(@*#?!$-]/.test(c); }
  function nope(what) { throw new Fail('this practice shell does not have ' + what, 2); }
  function lex(line) {
    var tokens = [], word = null, i = 0, n = line.length, c, j;
    function push(ch, q) { if (!word) word = []; word.push([ch, q]); }
    function end() { if (word) { tokens.push({ w: word }); word = null; } }
    while (i < n) {
      c = line[i];
      if (c === ' ' || c === '\t') { end(); i++; continue; }
      if (c === '#' && !word) break;
      if (c === "'") {
        j = line.indexOf("'", i + 1); if (j < 0) throw new Fail('a quote is not closed', 2);
        word = word || []; for (i++; i < j; i++) push(line[i], true); i++; continue;
      }
      if (c === '"') {
        word = word || []; i++;
        while (i < n && line[i] !== '"') {
          if (line[i] === '\\' && '"\\$`'.indexOf(line[i + 1]) >= 0) { push(line[i + 1], true); i += 2; continue; }
          if (line[i] === '$' && variable(line[i + 1])) nope('variables. Put a $ in single quotes');
          if (line[i] === '`') nope('commands inside commands');
          push(line[i], true); i++;
        }
        if (i >= n) throw new Fail('a quote is not closed', 2);
        i++; continue;
      }
      if (c === '\\') { if (i + 1 < n) push(line[i + 1], true); i += 2; continue; }
      if (c === '|') { end(); if (line[i + 1] === '|') { tokens.push({ op: '||' }); i += 2; } else { tokens.push({ op: '|' }); i++; } continue; }
      if (c === '&') { if (line[i + 1] === '&') { end(); tokens.push({ op: '&&' }); i += 2; continue; } nope('programs in the background (&)'); }
      if (c === ';' || c === '\n') { end(); tokens.push({ op: ';' }); i++; continue; }
      if (c === '>' || c === '<') {
        var fd = c === '<' ? 0 : 1;
        if (c === '>' && word && word.length === 1 && !word[0][1] && /[12]/.test(word[0][0])) { fd = +word[0][0]; word = null; } else end();
        var op = c; if (c === '>' && line[i + 1] === '>') { op = '>>'; i++; }
        i++; if (line[i] === '&') nope('>& redirects');
        tokens.push({ op: op, fd: fd }); continue;
      }
      if (c === '(' || c === ')') nope('brackets for groups. Put them in quotes');
      if (c === '`' || (c === '$' && variable(line[i + 1]))) nope(c === '`' ? 'commands inside commands' : 'variables. Put a $ in single quotes');
      push(c, false); i++;
    }
    end(); return tokens;
  }
  function parse(line) {
    var t = lex(line), list = [], cmds = [], cmd = { words: [], redirs: [] }, when = ';', i;
    function empty() { return !cmd.words.length && !cmd.redirs.length; }
    function bad(what) { throw new Fail('syntax error near ' + what, 2); }
    for (i = 0; i < t.length; i++) {
      var x = t[i];
      if (x.w) { cmd.words.push(x.w); continue; }
      if (x.op === '<' || x.op === '>' || x.op === '>>') { if (!t[i + 1] || !t[i + 1].w) bad('"' + x.op + '": it needs a file name after it'); cmd.redirs.push({ op: x.op, fd: x.fd, to: t[++i].w }); continue; }
      if (empty()) bad('"' + x.op + '"');
      cmds.push(cmd); cmd = { words: [], redirs: [] };
      if (x.op !== '|') { list.push({ when: when, cmds: cmds }); cmds = []; when = x.op; }
    }
    if (!empty()) cmds.push(cmd); else if (cmds.length || when === '&&' || when === '||') bad('the end of the line');
    if (cmds.length) list.push({ when: when, cmds: cmds });
    return list;
  }

  /* ---------- names and patterns ---------- */
  function esc(c) { return /[.*+?^${}()|[\]\\\/]/.test(c) ? '\\' + c : c; }
  var CLASSES = { digit: '0-9', alpha: 'A-Za-z', alnum: 'A-Za-z0-9', upper: 'A-Z', lower: 'a-z', space: ' \\t\\n\\r\\f\\v', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f', word: 'A-Za-z0-9_' };
  /* a bracket expression that starts at s[i]. Returns [javascript, next index] or null when it is not one */
  function bracket(s, i, shellGlob) {
    var j = i + 1, neg = false, body = '', first = true, m;
    if (s[j] === '^' || (shellGlob && s[j] === '!')) { neg = true; j++; }
    while (j < s.length && (first || s[j] !== ']')) {
      first = false;
      m = /^\[:([a-z]+):\]/.exec(s.slice(j));
      if (m && has(CLASSES, m[1])) { body += CLASSES[m[1]]; j += m[0].length; continue; }
      body += (s[j] === '\\' || s[j] === ']' || s[j] === '[' || s[j] === '^') ? '\\' + s[j] : s[j]; j++;
    }
    return s[j] === ']' ? ['[' + (neg ? '^' : '') + body + ']', j + 1] : null;
  }
  /* a file name pattern. pairs are [character, was it quoted] */
  function globRe(pairs, flags) {
    var out = '^', text = pairs.map(function (p) { return p[0]; }).join(''), i = 0, b;
    while (i < pairs.length) {
      var c = pairs[i][0];
      if (!pairs[i][1] && c === '*') out += '[^/]*';
      else if (!pairs[i][1] && c === '?') out += '[^/]';
      else if (!pairs[i][1] && c === '[' && (b = bracket(text, i, true))) { out += b[0]; i = b[1]; continue; }
      else out += esc(c);
      i++;
    }
    return new RegExp(out + '$', flags || '');
  }
  function quotedPairs(s) { return String(s).split('').map(function (c) { return [c, false]; }); }

  /* a grep pattern, basic or extended, as a javascript expression */
  function regex(p, extended) {
    var out = '', i = 0, start = true, b, m;
    while (i < p.length) {
      var c = p[i], n = p[i + 1];
      if (c === '[') { b = bracket(p, i, false); if (!b) throw new Fail('grep: Unmatched [', 2); out += b[0]; i = b[1]; start = false; continue; }
      if (c === '\\') {
        if (n === undefined) throw new Fail('grep: Trailing backslash', 2);
        if (!extended && (n === '(' || n === '|')) { out += n; i += 2; start = true; continue; }
        if (!extended && (n === ')' || n === '+' || n === '?' || n === '{' || n === '}')) { out += n; i += 2; start = false; continue; }
        if ('wWsSbB'.indexOf(n) >= 0) out += '\\' + n;
        else if (n === '<' || n === '>') out += '\\b';
        else if (/\d/.test(n)) throw new Fail('grep: this practice shell does not have back references', 2);
        else out += esc(n);
        i += 2; start = false; continue;
      }
      if (c === '.') out += '.';
      else if (c === '*') out += start ? '\\*' : '*';
      else if (c === '^') { if (extended || start) { out += '^'; i++; continue; } out += '\\^'; }
      else if (c === '$') { out += extended || i === p.length - 1 || p.slice(i + 1, i + 3) === '\\)' || p.slice(i + 1, i + 3) === '\\|' ? '$' : '\\$'; }
      else if (extended && (c === '+' || c === '?')) out += start ? '\\' + c : c;
      else if (extended && (c === '(' || c === '|')) { out += c; i++; start = true; continue; }
      else if (extended && c === ')') out += c;
      else if (extended && c === '{' && (m = /^\{(\d+)(,\d*)?\}/.exec(p.slice(i)))) { out += m[0]; i += m[0].length; continue; }
      else out += esc(c);
      i++; start = false;
    }
    return out;
  }

  function lines(text) { var a = text.split('\n'); if (a[a.length - 1] === '') a.pop(); return a; }
  function chunks(text) { return text.match(/[^\n]*\n|[^\n]+$/g) || []; }        /* lines with their ends, so nothing is added or lost */
  function pad(v, w) { v = String(v); while (v.length < w) v = ' ' + v; return v; }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  function options(cmd, args, flags, values, code) {
    var o = {}, rest = [], i, j, a, f, v, done = false;
    for (i = 0; i < args.length; i++) {
      a = args[i];
      if (done || a === '-' || a.charAt(0) !== '-') { rest.push(a); continue; }
      if (a === '--') { done = true; continue; }
      if (a.charAt(1) === '-') throw new Fail(cmd + ': this practice shell knows only the short options, not ' + a, code);
      for (j = 1; j < a.length; j++) {
        f = a.charAt(j);
        if (values.indexOf(f) >= 0) {
          v = a.slice(j + 1); if (v === '') { if (++i >= args.length) throw new Fail(cmd + ": option requires an argument -- '" + f + "'", code); v = args[i]; }
          (o[f] = o[f] || []).push(v); break;
        }
        if (flags.indexOf(f) < 0) throw new Fail(cmd + ": invalid option -- '" + f + "' (type help to see what this shell has)", code);
        o[f] = true;
      }
    }
    return { o: o, rest: rest };
  }
  function last(a) { return a[a.length - 1]; }

  S.machine = function (spec) {
    var user = spec.user || 'you', home = spec.home || '/home/' + user;
    function folder(mode) { return { d: true, mode: mode === undefined ? 493 : mode, kids: Object.create(null) }; }      /* 493 is 755 */
    function leaf(data, mode) { return { d: false, mode: mode === undefined ? 420 : mode, data: data }; }              /* 420 is 644 */
    var top = folder(), M = { cwd: home, old: null };

    function parts(path) {
      var p = path.charAt(0) === '/' ? path : M.cwd + '/' + path, out = [];
      p.split('/').forEach(function (s) { if (s === '' || s === '.') return; if (s === '..') out.pop(); else out.push(s); });
      return out;
    }
    function full(path) { return '/' + parts(path).join('/'); }
    function find(path) {
      if (path === '') return { error: 'No such file or directory' };
      if (path === '/dev/null') return { node: leaf(''), sink: true };
      var at = top, p = parts(path), i;
      for (i = 0; i < p.length; i++) {
        if (!at.d) return { error: 'Not a directory' };
        if (!(at.mode & 64)) return { error: 'Permission denied' };                                                    /* 64: you may pass through the folder */
        if (!at.kids[p[i]]) return { error: 'No such file or directory', parent: i === p.length - 1 ? at : null, name: p[i] };
        at = at.kids[p[i]];
      }
      if (/\/$/.test(path) && !at.d) return { error: 'Not a directory' };
      return { node: at };
    }
    (function build() {
      Object.keys(spec.files).forEach(function (p) {
        var v = spec.files[p], s = p.split('/').filter(Boolean), at = top, i;
        for (i = 0; i < s.length - 1; i++) at = at.kids[s[i]] || (at.kids[s[i]] = folder());
        if (v === null) at.kids[s[i]] = at.kids[s[i]] || folder();
        else if (typeof v === 'string') at.kids[s[i]] = leaf(v);
        else if (v.data === null) { at.kids[s[i]] = at.kids[s[i]] || folder(); at.kids[s[i]].mode = v.mode; }
        else at.kids[s[i]] = leaf(v.data, v.mode);
      });
      var at = top; home.split('/').filter(Boolean).forEach(function (n) { at = at.kids[n] || (at.kids[n] = folder()); });
    })();

    M.stat = function (path) { var f = find(path); return f.node ? { dir: f.node.d, mode: f.node.mode, data: f.node.data } : null; };
    /* every file with its mode, so that a test can see what a command changed */
    M.snapshot = function () {
      var out = {};
      (function walk(n, p) { Object.keys(n.kids).sort().forEach(function (k) { var x = n.kids[k], q = p + '/' + k; out[q] = x.mode.toString(8) + (x.d ? '/' : ' ' + x.data); if (x.d) walk(x, q); }); })(top, '');
      return out;
    };

    /* every name below a folder, in order. shown is the path as you typed it */
    function walk(node, shown, depth, visit) {
      visit(node, shown, depth);
      if (node.d && node.mode & 256) Object.keys(node.kids).sort().forEach(function (k) { walk(node.kids[k], /\/$/.test(shown) ? shown + k : shown + '/' + k, depth + 1, visit); });
    }

    /* ---------- expanding words ---------- */
    function text(word) { return word.map(function (p) { return p[0]; }).join(''); }
    function expand(word) {
      if (word.length && !word[0][1] && word[0][0] === '~' && (word.length === 1 || word[1][0] === '/')) word = quotedPairs(home).map(function (p) { return [p[0], true]; }).concat(word.slice(1));
      if (!word.some(function (p) { return !p[1] && (p[0] === '*' || p[0] === '?' || p[0] === '['); })) return [text(word)];
      var segs = [[]]; word.forEach(function (p) { if (p[0] === '/') segs.push([]); else segs[segs.length - 1].push(p); });
      var found = [''];
      segs.forEach(function (seg, i) {
        var next = [];
        if (!seg.length) { found = found.map(function (x) { return i === 0 ? '/' : x + '/'; }); return; }
        var magic = seg.some(function (p) { return !p[1] && (p[0] === '*' || p[0] === '?' || p[0] === '['); });
        found.forEach(function (base) {
          var join = function (name) { return base === '' || /\/$/.test(base) ? base + name : base + '/' + name; };
          if (!magic) { var q = join(text(seg)); if (find(q).node) next.push(q); return; }
          var dir = find(base === '' ? '.' : base).node; if (!dir || !dir.d || !(dir.mode & 256)) return;
          var re = globRe(seg);
          Object.keys(dir.kids).sort().forEach(function (k) { if (k.charAt(0) === '.' && seg[0][0] !== '.') return; if (re.test(k)) next.push(join(k)); });
        });
        found = next;
      });
      return found.length ? found.sort() : [text(word)];
    }

    /* ---------- the commands ---------- */
    function read(cmd, name, io, missing) {
      if (name === '-') { if (io.stdin === null) throw new Fail(cmd + ' is waiting for you to type. Give it a file name, or send something into it with |'); return io.stdin; }
      var f = find(name), why = f.error || (f.node.d ? 'Is a directory' : !(f.node.mode & 256) ? 'Permission denied' : '');
      if (why) throw new Fail((missing || cmd + ': ' + name) + ': ' + why);
      return f.node.data;
    }
    /* runs one file after another, and keeps going when one of them fails */
    function each(names, io, fn) {
      var code = 0;
      names.forEach(function (name, i) { try { fn(name, i); } catch (e) { if (!(e instanceof Fail)) throw e; io.err(e.msg); code = e.code; } });
      return code;
    }
    function write(path, data, append) {
      var f = find(path);
      if (f.sink) return;
      if (f.node) {
        if (f.node.d) throw new Fail('bash: ' + path + ': Is a directory');
        if (!(f.node.mode & 128)) throw new Fail('bash: ' + path + ': Permission denied');
        f.node.data = append ? f.node.data + data : data; return;
      }
      if (!f.parent || /\/$/.test(path)) throw new Fail('bash: ' + path + ': ' + (f.error || 'No such file or directory'));
      if (!(f.parent.mode & 128)) throw new Fail('bash: ' + path + ': Permission denied');
      f.parent.kids[f.name] = leaf(data);
    }

    function mode(spec2, old, isDir) {
      if (/^[0-7]{1,4}$/.test(spec2)) return parseInt(spec2, 8);
      var m = old;
      spec2.split(',').forEach(function (clause) {
        var x = /^([ugoa]*)((?:[-+=][rwxX]*)+)$/.exec(clause); if (!x) throw new Fail("chmod: invalid mode: '" + spec2 + "'");
        var who = x[1], mask = 0;
        if (!who) mask = 493;                                   /* no letter: everyone, minus what the usual umask 022 protects */
        if (/[ua]/.test(who)) mask |= 448; if (/[ga]/.test(who)) mask |= 56; if (/[oa]/.test(who)) mask |= 7;
        x[2].match(/[-+=][rwxX]*/g).forEach(function (op) {
          var bits = 0; if (op.indexOf('r') > 0) bits |= 292; if (op.indexOf('w') > 0) bits |= 146; if (op.indexOf('x') > 0 || (op.indexOf('X') > 0 && (isDir || m & 73))) bits |= 73;
          if (op.charAt(0) === '+') m |= bits & mask;
          else if (op.charAt(0) === '-') m &= ~(bits & mask);
          else m = (m & ~(who ? mask : 511)) | (bits & mask);
        });
      });
      return m;
    }
    function rwx(n) { return (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-'); }

    function bitsWords(m) { return rwx(m >> 6) + rwx(m >> 3) + rwx(m); }

    var C = {};
    C.pwd = function (a, io) { io.out(M.cwd + '\n'); };
    C.help = function (a, io) { io.out(S.COMMANDS.map(function (c) { return (c[0] + '      ').slice(0, 7) + c[1]; }).join('\n') + '\nJoin them with |, save output with > and use * in file names.\n'); };
    C.cd = function (a, io) {
      if (a.length > 1) throw new Fail('bash: cd: too many arguments');
      var to = a.length ? a[0] : home;
      if (to === '-') { if (!M.old) throw new Fail('bash: cd: OLDPWD not set'); to = M.old; io.out(to + '\n'); }
      var f = find(to), why = f.error || (!f.node.d ? 'Not a directory' : !(f.node.mode & 64) ? 'Permission denied' : '');
      if (why) throw new Fail('bash: cd: ' + to + ': ' + why);
      var was = M.cwd; M.cwd = full(to); M.old = was;
    };
    C.echo = function (a, io) {
      var end = '\n', plain = true, i = 0;
      while (/^-[neE]+$/.test(a[i] || '')) { if (a[i].indexOf('n') > 0) end = ''; if (a[i].indexOf('e') > 0) plain = false; i++; }
      var s = a.slice(i).join(' ');
      if (!plain) s = s.replace(/\\([nt\\])/g, function (m, c) { return c === 'n' ? '\n' : c === 't' ? '\t' : '\\'; });
      io.out(s + end);
    };
    C.cat = function (args, io) {
      var p = options('cat', args, 'n', '', 1), n = 0;
      return each(p.rest.length ? p.rest : ['-'], io, function (name) {
        var t = read('cat', name, io);
        io.out(p.o.n ? chunks(t).map(function (l) { return pad(++n, 6) + '\t' + l; }).join('') : t);
      });
    };
    function headTail(cmd, args, io, pick) {
      var a = []; args.forEach(function (x, i) { if (/^-\d+$/.test(x) && args[i - 1] !== '-n') a.push('-n', x.slice(1)); else a.push(x); });
      var p = options(cmd, a, 'q', 'n', 1), n = p.o.n ? last(p.o.n) : '10', names = p.rest.length ? p.rest : ['-'], shown = 0;
      if (!/^[+-]?\d+$/.test(n)) throw new Fail(cmd + ": invalid number of lines: '" + n + "'");
      return each(names, io, function (name) {
        var t = read(cmd, name, io, cmd + ": cannot open '" + name + "' for reading");
        if (names.length > 1 && !p.o.q) io.out((shown++ ? '\n' : '') + '==> ' + (name === '-' ? 'standard input' : name) + ' <==\n');
        io.out(pick(chunks(t), n).join(''));
      });
    }
    C.head = function (args, io) { return headTail('head', args, io, function (l, n) { return n.charAt(0) === '-' ? l.slice(0, Math.max(0, l.length + +n)) : l.slice(0, +n); }); };
    C.tail = function (args, io) { return headTail('tail', args, io, function (l, n) { return n.charAt(0) === '+' ? l.slice(Math.max(0, +n - 1)) : l.slice(Math.max(0, l.length - Math.abs(+n))); }); };
    C.wc = function (args, io) {
      var p = options('wc', args, 'lwc', '', 1), cols = ['l', 'w', 'c'].filter(function (k) { return p.o[k]; });
      if (!cols.length) cols = ['l', 'w', 'c'];
      var names = p.rest.length ? p.rest : [''], rows = [], total = { l: 0, w: 0, c: 0 }, size = 0, pipe = false;
      var code = each(names, io, function (name) {
        var t = read('wc', name || '-', io), r = { name: name, l: t.split('\n').length - 1, w: (t.match(/\S+/g) || []).length, c: t.length };
        if ((name === '' || name === '-') && !io.stdinFile) pipe = true;
        rows.push(r); size += r.c; total.l += r.l; total.w += r.w; total.c += r.c;
      });
      var width = cols.length === 1 && names.length === 1 ? 1 : pipe ? 7 : String(size).length;
      if (names.length > 1) rows.push({ name: 'total', l: total.l, w: total.w, c: total.c });
      io.out(rows.map(function (r) { return cols.map(function (k) { return pad(r[k], width); }).join(' ') + (r.name ? ' ' + r.name : '') + '\n'; }).join(''));
      return code;
    };
    C.grep = function (args, io) {
      var p = options('grep', args, 'ivcnoEFwlrhHqs', 'e', 2), o = p.o, rest = p.rest;
      var pats = o.e || (rest.length ? [rest.shift()] : null);
      if (!pats) throw new Fail('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
      var src = [].concat.apply([], pats.map(function (x) { return x.split('\n'); })).map(function (x) { return o.F ? x.split('').map(esc).join('') : regex(x, o.E); });
      var body = '(?:' + src.join('|') + ')'; if (o.w) body = '(?<![A-Za-z0-9_])' + body + '(?![A-Za-z0-9_])';
      var re, all;
      try { re = new RegExp(body, o.i ? 'i' : ''); all = new RegExp(body, o.i ? 'gi' : 'g'); } catch (e) { throw new Fail('grep: this pattern is not valid', 2); }
      var names = rest.length ? rest : [o.r ? '.' : '-'], list = [], recursedDir = false, hit = false, failed = 0;
      names.forEach(function (name) {
        var f = name === '-' ? null : find(name);
        if (o.r && f && f.node && f.node.d) {
          recursedDir = true;
          walk(f.node, name, 0, function (n, shown) { if (!n.d) list.push(rest.length ? shown : shown.replace(/^\.\//, '')); });
        } else list.push(name);
      });
      var named = !o.h && (o.H || names.length > 1 || recursedDir);
      var quiet = o.s ? { stdin: io.stdin, err: function () {} } : io;
      failed = each(list, quiet, function (name) {
        if (o.c && name !== '-' && (find(name).node || {}).d) io.out((named ? name + ':' : '') + '0\n');     /* the real one counts 0 in a folder, and complains */
        var t = read('grep', name, io), label = name === '-' ? '(standard input)' : name, count = 0, out = '';
        lines(t).forEach(function (l, i) {
          if (re.test(l) === !!o.v) return;
          count++;
          if (o.c || o.l || o.q) return;
          var head = (named ? label + ':' : '') + (o.n ? (i + 1) + ':' : '');
          if (!o.o) { out += head + l + '\n'; return; }
          if (!o.v) (l.match(all) || []).forEach(function (m) { if (m) out += head + m + '\n'; });
        });
        if (count) hit = true;
        if (o.q) return;
        if (o.l) { if (count) io.out(label + '\n'); }
        else if (o.c) io.out((named ? label + ':' : '') + count + '\n');
        else io.out(out);
      });
      return failed && !(o.q && hit) ? 2 : hit ? 0 : 1;
    };
    C.sort = function (args, io) {
      var p = options('sort', args, 'nrufbs', 'kt', 2), o = p.o, sep = o.t ? last(o.t) : null;
      if (sep !== null && sep.length !== 1) throw new Fail("sort: multi-character tab '" + sep + "'", 2);
      var keys = (o.k || []).map(function (s) {
        var x = /^(\d+)([nrfb]*)(?:,(\d+)([nrfb]*))?$/.exec(s);
        if (!x || x[1] === '0') throw new Fail("sort: this practice shell takes keys like -k 2 or -k 2,2n, not '" + s + "'", 2);
        var m = x[2] + (x[4] || '');
        return { from: +x[1], to: x[3] ? +x[3] : null, n: m ? /n/.test(m) : o.n, r: m ? /r/.test(m) : o.r, f: m ? /f/.test(m) : o.f };
      });
      if (!keys.length) keys = [{ from: 1, to: null, n: o.n, r: o.r, f: o.f }];
      var all = [], code = each(p.rest.length ? p.rest : ['-'], io, function (name) { all = all.concat(lines(read('sort', name, io, 'sort: cannot read: ' + name))); });
      if (code) return 2;
      function part(line, k) {
        if (k.from === 1 && k.to === null) return line;
        if (sep !== null) return line.split(sep).slice(k.from - 1, k.to === null ? undefined : k.to).join(sep);
        return (line.match(/\s*\S+/g) || []).slice(k.from - 1, k.to === null ? undefined : k.to).join('');
      }
      function num(s) { var x = /^\s*(-?(\d+(\.\d*)?|\.\d+))/.exec(s); return x ? +x[1] : 0; }
      function byKeys(a, b) {
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i], x = part(a, k), y = part(b, k);
          var c = k.n ? cmp(num(x), num(y)) : k.f ? cmp(x.toUpperCase(), y.toUpperCase()) : cmp(x, y);
          if (c) return k.r ? -c : c;
        }
        return 0;
      }
      all.sort(function (a, b) { return byKeys(a, b) || (o.u || o.s ? 0 : (o.r ? -1 : 1) * cmp(a, b)); });
      if (o.u) all = all.filter(function (l, i) { return !i || byKeys(all[i - 1], l) !== 0; });
      io.out(all.map(function (l) { return l + '\n'; }).join(''));
    };
    C.uniq = function (args, io) {
      var p = options('uniq', args, 'cdui', '', 1), o = p.o, out = '', t;
      if (p.rest.length > 1) throw new Fail('uniq: this practice shell writes to a file only with >');
      t = read('uniq', p.rest[0] || '-', io);
      var same = function (a, b) { return o.i ? a.toUpperCase() === b.toUpperCase() : a === b; }, l = lines(t), i = 0, j;
      while (i < l.length) {
        for (j = i + 1; j < l.length && same(l[i], l[j]); j++) { /* count the neighbours */ }
        var n = j - i;
        if ((!o.d || n > 1) && (!o.u || n === 1)) out += (o.c ? pad(n, 7) + ' ' : '') + l[i] + '\n';
        i = j;
      }
      io.out(out);
    };
    C.cut = function (args, io) {
      var p = options('cut', args, 's', 'dfc', 1), o = p.o;
      if (!o.f === !o.c) throw new Fail(o.f ? 'cut: only one list may be specified' : 'cut: you must specify a list of bytes, characters, or fields');
      var d = o.d ? last(o.d) : '\t';
      if (o.d && o.c) throw new Fail('cut: an input delimiter may be specified only when operating on fields');
      if (d.length !== 1) throw new Fail('cut: the delimiter must be a single character');
      var ranges = last(o.f || o.c).split(',').map(function (s) {
        var x = /^(\d*)(-?)(\d*)$/.exec(s);
        if (!x || (!x[1] && !x[3])) throw new Fail("cut: invalid field value '" + s + "'");
        var from = x[1] ? +x[1] : 1, to = x[3] ? +x[3] : x[2] ? Infinity : from;
        if (x[1] === '0' || to === 0) throw new Fail('cut: fields are numbered from 1');
        if (to < from) throw new Fail('cut: invalid decreasing range');
        return [from, to];
      });
      function wanted(n) { return ranges.some(function (r) { return n >= r[0] && n <= r[1]; }); }
      return each(p.rest.length ? p.rest : ['-'], io, function (name) {
        var out = '';
        lines(read('cut', name, io)).forEach(function (l) {
          if (o.c) out += l.split('').filter(function (c, i) { return wanted(i + 1); }).join('') + '\n';
          else if (l.indexOf(d) < 0) { if (!o.s) out += l + '\n'; }
          else out += l.split(d).filter(function (x, i) { return wanted(i + 1); }).join(d) + '\n';
        });
        io.out(out);
      });
    };
    C.tr = function (args, io) {
      var p = options('tr', args, 'ds', '', 1), o = p.o;
      function set(s) {
        var out = [], i = 0, m, c;
        function one() { var x = s[i++]; if (x === '\\' && i < s.length) { var y = s[i++]; return y === 'n' ? '\n' : y === 't' ? '\t' : y === 'r' ? '\r' : y; } return x; }
        while (i < s.length) {
          m = /^\[:(upper|lower|digit|alpha|alnum|space|punct)\:\]/.exec(s.slice(i));
          if (m) { var re = new RegExp('[' + CLASSES[m[1]] + ']'); for (c = 0; c < 128; c++) if (re.test(String.fromCharCode(c))) out.push(String.fromCharCode(c)); i += m[0].length; continue; }
          var a = one();
          if (s[i] === '-' && i + 1 < s.length) { i++; var b = one(); if (b < a) throw new Fail("tr: range-endpoints of '" + a + '-' + b + "' are in reverse collating sequence order"); for (c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) out.push(String.fromCharCode(c)); } else out.push(a);
        }
        return out;
      }
      var want = o.d && !o.s ? 1 : o.d ? 2 : o.s && p.rest.length === 1 ? 1 : 2;
      if (p.rest.length < want) throw new Fail('tr: missing operand' + (p.rest.length ? " after '" + last(p.rest) + "'" : ''));
      if (p.rest.length > want) throw new Fail("tr: extra operand '" + p.rest[want] + "'. It reads only what you send into it with | or <");
      var one = set(p.rest[0]), two = p.rest.length > 1 ? set(p.rest[1]) : null;
      var t = read('tr', '-', io);
      if (o.d) t = t.split('').filter(function (c) { return one.indexOf(c) < 0; }).join('');
      else if (two) { if (!two.length) throw new Fail('tr: when not truncating set1, string2 must be non-empty'); t = t.split('').map(function (c) { var i = one.lastIndexOf(c); return i < 0 ? c : two[Math.min(i, two.length - 1)]; }).join(''); }
      if (o.s) { var sq = o.d || two ? two : one; t = t.split('').filter(function (c, i, a) { return !(i && a[i - 1] === c && sq.indexOf(c) >= 0); }).join(''); }
      io.out(t);
    };
    C.ls = function (args, io) {
      var p = options('ls', args, 'aAl1r', '', 2), o = p.o, names = p.rest.length ? p.rest : ['.'], files = [], dirs = [], code = 0;
      names.forEach(function (name) {
        var f = find(name);
        if (f.error) { io.err("ls: cannot access '" + name + "': " + f.error); code = 2; }
        else if (f.node.d) dirs.push({ name: name, node: f.node });
        else files.push({ name: name, node: f.node });
      });
      var by = function (a, b) { return (o.r ? -1 : 1) * cmp(a.name, b.name); };
      files.sort(by); dirs.sort(by);
      function show(items) {
        if (!items.length) return '';
        if (!o.l) return items.map(function (x) { return x.name; }).join(io.tty && !o['1'] ? '  ' : '\n') + '\n';
        var size = function (x) { return x.node.d ? 4096 : x.node.data.length; };
        var w = Math.max.apply(null, items.map(function (x) { return String(size(x)).length; }));
        return items.map(function (x) {
          var m = x.node.mode, links = x.node.d ? 2 + Object.keys(x.node.kids).filter(function (k) { return x.node.kids[k].d; }).length : 1;
          return (x.node.d ? 'd' : '-') + rwx(m >> 6) + rwx(m >> 3) + rwx(m) + ' ' + links + ' ' + user + ' ' + user + ' ' + pad(size(x), w) + ' Jan  5 09:00 ' + x.name + '\n';
        }).join('');
      }
      var out = show(files), first = !files.length;
      dirs.forEach(function (d) {
        if (!(d.node.mode & 256)) { io.err("ls: cannot open directory '" + d.name + "': Permission denied"); code = 2; return; }
        var items = Object.keys(d.node.kids).filter(function (k) { return o.a || o.A || k.charAt(0) !== '.'; }).map(function (k) { return { name: k, node: d.node.kids[k] }; });
        if (o.a) items.push({ name: '.', node: d.node }, { name: '..', node: find(full(d.name) + '/..').node });
        items.sort(by);
        if (!first) out += '\n';
        first = false;
        if (names.length > 1) out += d.name + ':\n';
        if (o.l) out += 'total ' + items.reduce(function (s, x) { return s + Math.ceil((x.node.d ? 4096 : x.node.data.length) / 4096) * 4; }, 0) + '\n';
        out += show(items);
      });
      io.out(out);
      return code;
    };
    C.chmod = function (args, io) {
      if (args[0] === '-R') nope('chmod -R. Name the files, or use *');
      if (args.length < 2) throw new Fail(args.length ? "chmod: missing operand after '" + args[0] + "'" : 'chmod: missing operand');
      var how = args[0];
      mode(how, 0, false);
      return each(args.slice(1), io, function (name) {
        var f = find(name); if (f.error) throw new Fail("chmod: cannot access '" + name + "': " + f.error);
        if (f.sink) return;
        var was = f.node.mode;
        f.node.mode = mode(how, was, f.node.d);
        /* "chmod -w" leaves what umask protects, and says so */
        var meant = how.charAt(0) === '-' ? mode('a' + how, was, f.node.d) : f.node.mode;
        if (meant !== f.node.mode) throw new Fail('chmod: ' + name + ': new permissions are ' + bitsWords(f.node.mode) + ', not ' + bitsWords(meant));
      });
    };
    C.mkdir = function (args, io) {
      var p = options('mkdir', args, 'p', '', 1);
      if (!p.rest.length) throw new Fail('mkdir: missing operand');
      return each(p.rest, io, function (name) {
        var cannot = function (path, why) { throw new Fail("mkdir: cannot create directory '" + path + "': " + why); };
        function make(f, path) { if (!(f.parent.mode & 128)) cannot(path, 'Permission denied'); f.parent.kids[f.name] = folder(); }
        if (!p.o.p) {
          var f = find(name);
          if (f.node) cannot(name, 'File exists');
          if (!f.parent) cannot(name, f.error);
          make(f, name); return;
        }
        var names = name.replace(/\/+$/, '').split('/'), i, path, g;
        for (i = 0; i < names.length; i++) {
          if (names[i] === '') continue;
          path = names.slice(0, i + 1).join('/'); g = find(path);
          if (g.node) { if (!g.node.d) cannot(path, i === names.length - 1 ? 'File exists' : 'Not a directory'); continue; }
          if (!g.parent) cannot(path, g.error);
          make(g, path);
        }
      });
    };
    C.touch = function (args, io) {
      var p = options('touch', args, '', '', 1);
      if (!p.rest.length) throw new Fail('touch: missing file operand');
      return each(p.rest, io, function (name) {
        var f = find(name); if (f.node) return;
        if (!f.parent || /\/$/.test(name)) throw new Fail("touch: cannot touch '" + name + "': " + (f.error || 'No such file or directory'));
        if (!(f.parent.mode & 128)) throw new Fail("touch: cannot touch '" + name + "': Permission denied");
        f.parent.kids[f.name] = leaf('');
      });
    };
    C.find = function (args, io) {
      var names = [], tests = [], max = Infinity, i = 0, neg = false;
      while (i < args.length && args[i].charAt(0) !== '-' && args[i] !== '!') names.push(args[i++]);
      if (!names.length) names = ['.'];
      function value(flag) { if (i >= args.length) throw new Fail("find: missing argument to `" + flag + "'"); return args[i++]; }
      function add(fn) { var n = neg; neg = false; tests.push(function (node, shown) { return fn(node, shown) !== n; }); }
      while (i < args.length) {
        var flag = args[i++], v;
        if (flag === '!' || flag === '-not') { neg = !neg; continue; }
        if (flag === '-name' || flag === '-iname') { (function (re) { add(function (node, shown) { return re.test(shown.replace(/\/+$/, '').replace(/^.*\//, '') || '/'); }); })(globRe(quotedPairs(value(flag)), flag === '-iname' ? 'i' : '')); }
        else if (flag === '-type') { v = value(flag); if (v !== 'f' && v !== 'd') throw new Fail("find: this practice shell has -type f and -type d"); (function (d) { add(function (node) { return node.d === d; }); })(v === 'd'); }
        else if (flag === '-empty') add(function (node) { return node.d ? !Object.keys(node.kids).length : !node.data.length; });
        else if (flag === '-maxdepth') max = +value(flag);
        else if (flag === '-perm') {
          v = value(flag);
          var kind = v.charAt(0) === '-' || v.charAt(0) === '/' ? v.charAt(0) : '', body = kind ? v.slice(1) : v, bits;
          if (/^[0-7]{1,4}$/.test(body)) bits = parseInt(body, 8);
          else {
            bits = 0;
            body.split(',').forEach(function (clause) {
              var x = /^([ugoa]+)[=+]([rwx]+)$/.exec(clause); if (!x) throw new Fail("find: invalid mode '" + v + "'");
              var one = (x[2].indexOf('r') >= 0 ? 4 : 0) | (x[2].indexOf('w') >= 0 ? 2 : 0) | (x[2].indexOf('x') >= 0 ? 1 : 0);
              if (/[ua]/.test(x[1])) bits |= one << 6; if (/[ga]/.test(x[1])) bits |= one << 3; if (/[oa]/.test(x[1])) bits |= one;
            });
          }
          (function (k, b) { add(function (node) { return k === '-' ? (node.mode & b) === b : k === '/' ? !b || !!(node.mode & b) : node.mode === b; }); })(kind, bits);
        }
        else if (flag !== '-print') throw new Fail('find: this practice shell has -name, -iname, -type, -perm, -empty, -maxdepth and !, not ' + flag);
      }
      var out = '', code = 0;
      names.forEach(function (name) {
        var f = find(name);
        if (f.error) { io.err("find: '" + name + "': " + f.error); code = 1; return; }
        walk(f.node, name, 0, function (node, shown, depth) {
          if (depth <= max && tests.every(function (t) { return t(node, shown); })) out += shown + '\n';
          if (node.d && !(node.mode & 256) && depth < max) { io.err("find: '" + shown + "': Permission denied"); code = 1; }
        });
      });
      io.out(out);
      return code;
    };

    /* ---------- running a line ---------- */
    function one(cmd, stdin, stdinFile, piped, sink, screen) {
      var out = '', errs = [], code = 0, i;
      var argv = []; cmd.words.forEach(function (w) { argv = argv.concat(expand(w)); });
      var toOut = null, toErr = null;
      var io = {
        stdin: stdin, stdinFile: stdinFile, tty: screen && !piped && !cmd.redirs.some(function (r) { return r.fd === 1; }),
        out: function (s) { if (out.length < MAX) out += s; }, err: function (s) { errs.push(s); }
      };
      try {
        for (i = 0; i < cmd.redirs.length; i++) {                 /* the shell opens files before the program starts, so > empties a file at once */
          var r = cmd.redirs[i], to = expand(r.to);
          if (to.length !== 1) throw new Fail('bash: ambiguous redirect');
          if (r.op === '<') { io.stdin = read('bash', to[0], io, 'bash: ' + to[0]); io.stdinFile = true; continue; }
          write(to[0], '', r.op === '>>');
          if (r.fd === 2) toErr = { path: to[0] }; else toOut = { path: to[0] };
        }
        if (argv.length) {
          var name = argv[0];
          if (!has(C, name)) throw new Fail('bash: ' + name + ': command not found. Type help to see what this practice shell has.', 127);
          code = C[name](argv.slice(1), io) || 0;
        }
      } catch (e) {
        if (!(e instanceof Fail)) throw e;
        io.err(e.msg); code = e.code;
      }
      var errText = errs.map(function (s) { return s + '\n'; }).join('');
      if (toOut) { write(toOut.path, out, true); out = ''; }
      if (toErr) { write(toErr.path, errText, true); errText = ''; }
      sink.err += errText;
      return { out: out, code: code };
    }

    /* how.screen: the output goes to a screen, so ls prints in columns */
    M.run = function (line, how) {
      var sink = { out: '', err: '' }, code = 0, list;
      try { list = parse(String(line).slice(0, 2000)); }
      catch (e) { if (!(e instanceof Fail)) throw e; return { out: '', err: 'bash: ' + e.msg + '\n', code: e.code }; }
      list.forEach(function (p) {
        if ((p.when === '&&' && code !== 0) || (p.when === '||' && code === 0)) return;
        var data = null, i, r, keep = M.cwd, old = M.old;
        for (i = 0; i < p.cmds.length; i++) {
          r = one(p.cmds[i], data, false, i < p.cmds.length - 1, sink, !!(how && how.screen));
          data = r.out; code = r.code;
          if (p.cmds.length > 1) { M.cwd = keep; M.old = old; }            /* a command in a pipe cannot move you */
        }
        if (sink.out.length < MAX) sink.out += data;
      });
      var out = sink.out.length > MAX ? sink.out.slice(0, MAX) + '\n... (cut: too long to show)\n' : sink.out;
      return { out: out, err: sink.err, code: code };
    };
    return M;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
