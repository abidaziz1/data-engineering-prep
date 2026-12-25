/* Shared helpers: safe text, tiny markdown, syntax highlighting, storage. No dependencies. */
(function () {
  var LAB = (window.LAB = window.LAB || {});

  LAB.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Inline markup: **bold**, `code`, ==mark==, newline -> <br> */
  LAB.md = function (s) {
    return LAB.esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/==(.+?)==/g, '<mark>$1</mark>')
      .replace(/\n/g, '<br>');
  };

  /* Block markup: blank line = new paragraph, lines starting with "- " = bullets */
  LAB.mdBlock = function (s) {
    return String(s == null ? '' : s)
      .split(/\n{2,}/)
      .map(function (p) {
        var lines = p.split('\n');
        if (lines.every(function (l) { return /^- /.test(l); })) {
          return '<ul>' + lines.map(function (l) { return '<li>' + LAB.md(l.slice(2)) + '</li>'; }).join('') + '</ul>';
        }
        return '<p>' + LAB.md(p) + '</p>';
      })
      .join('');
  };

  LAB.store = {
    get: function (k, d) {
      try {
        var v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  LAB.$ = function (sel, root) { return (root || document).querySelector(sel); };
  LAB.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* Load script files when a screen needs them, one after the other, and each file once. on(true) when all are there, on(false) when one did not load. */
  var loads = {};
  LAB.need = function (files, on) {
    var f = files[0]; if (!f) { on(true); return; }
    var x = loads[f] || (loads[f] = { w: [] });
    function next(ok) { if (ok) LAB.need(files.slice(1), on); else on(false); }
    if (x.ok) { next(true); return; }
    x.w.push(next); if (x.el) return;
    var el = x.el = document.createElement('script'); el.src = f;
    el.onload = function () { x.ok = true; x.w.splice(0).forEach(function (w) { w(true); }); };
    el.onerror = function () { delete loads[f]; el.parentNode.removeChild(el); x.w.forEach(function (w) { w(false); }); };      /* the next visit of the screen tries again */
    document.head.appendChild(el);
  };

  /* Deterministic shuffle so "put in order" games look the same on every visit. */
  LAB.shuffle = function (arr, seedStr) {
    var seed = 0, i;
    for (i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    var a = arr.map(function (v, idx) { return [v, idx]; });
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    /* never return the already-correct order */
    var same = a.every(function (p, idx) { return p[1] === idx; });
    if (same && a.length > 1) { var x = a[0]; a[0] = a[a.length - 1]; a[a.length - 1] = x; }
    return a; /* [[value, originalIndex], ...] */
  };

  /* ---------- Syntax highlighting ---------- */
  var SQL_KW = 'select|from|where|join|left|right|inner|outer|full|cross|on|as|and|or|not|in|is|null|with|case|when|then|else|end|group|by|order|having|limit|offset|union|all|distinct|over|partition|rows|range|between|preceding|following|current|row|unbounded|qualify|create|or|replace|table|view|schema|database|warehouse|role|user|grant|revoke|alter|drop|insert|into|values|update|set|delete|merge|using|matched|truncate|use|show|describe|copy|stage|pipe|stream|task|clone|undrop|transient|temporary|if|exists|cluster|masking|policy|returns|usage|select|future|tables|schemas|to|resume|suspend|execute|lateral|flatten|input|outer|ilike|like|asc|desc|true|false|interval|date|timestamp|varchar|number|string|variant|boolean|integer|int|float|primary|key|foreign|references|constraint|default|comment|file_format|format|type|auto_ingest|integration|storage|url|schedule|after|when|at|before|offset|statement|retention|data_retention_time_in_days|min|max|sum|avg|count|exclude|of|any|pivot|unpivot|sample|tablesample|files|pattern|on_error|purge|force|notification|auto_refresh|target_lag|refresh_mode|downstream|initialize|dynamic|share|listing|replication|failover|monitor|credit_quota|triggers|notify|auto_suspend|auto_resume|initially_suspended|warehouse_size|max_cluster_count|min_cluster_count|scaling_policy|query_acceleration|managed|access|ownership|grants|roles|tag|allowed_values|operate|modify|apply|ingest|materialized|external|iceberg|volume|catalog|base_location|append_only|insert_only|show_initial_rows|declare|begin|exception|return|call|procedure|function|language|runtime_version|packages|handler|secure|recursive|connect|prior|start|returning|top|seed|swap|rename|unset|validation_mode|match_by_column_name|skip_header|field_delimiter|compression|strip_outer_array|size_limit|iff|nulls|rlike|regexp|collate|natural|asof|match_condition|generator|row_access|projection|aggregation|alert|network|authentication|git|api|notebook|streamlit|service|semantic';
  /* T-SQL for Synapse and Azure SQL: added only to the 'tsql' language, so other tutorials color SQL exactly as before */
  var TSQL_EXTRA = 'distribution|hash|round_robin|replicated|clustered|columnstore|heap|nonclustered|openrowset|bulk|external|data_source|credential|identity|file_type|parser_version|header_row|fieldterminator|rowterminator|firstrow|statistics|resource|workload|classifier|importance|mask|masked|security|policy|predicate|filter|block|schemabinding|state|dbo|nolock|pause|resume|go|exec|execute|sp_executesql|datepart|dateadd|datediff|getdate|sysdatetime|isnull|coalesce|convert|cast|try_cast|try_convert|nvarchar|bigint|smallint|tinyint|decimal|datetime2|datetimeoffset|uniqueidentifier|bit|money|char|nchar|text|ntext|varbinary|rows|rowcount|output|inserted|deleted|identity_insert|nocount|rebuild|reorganize|compression|page|row_number|rank|dense_rank|ntile|lag|lead|first_value|last_value|cume_dist|percent_rank|approx_count_distinct|string_agg|openjson|json_value|json_query|isjson|filepath|filename|format|with|copy|into';
  var PY_KW = 'def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|with|try|except|finally|raise|yield|lambda|pass|break|continue|global|nonlocal|assert|del|async|await';
  var PY_BI = 'print|len|range|list|dict|set|tuple|str|int|float|bool|open|sorted|enumerate|zip|map|filter|sum|min|max|any|all|isinstance|next|iter|super|type|round|abs|bytes';
  var YAML_KW = 'true|false|null|yes|no';
  var BASH_KW = 'if|then|else|fi|for|do|done|while|case|esac|export|cd|echo|set';
  var DOCKER_KW = 'FROM|RUN|CMD|COPY|ADD|ENTRYPOINT|WORKDIR|ENV|ARG|EXPOSE|USER|VOLUME|LABEL|HEALTHCHECK';
  var JAVA_KW = 'abstract|assert|boolean|break|byte|case|catch|char|class|continue|default|do|double|else|enum|extends|final|finally|float|for|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|record|return|short|static|super|switch|synchronized|this|throw|throws|transient|try|var|void|volatile|while|yield|true|false|null';
  var SCALA_KW = 'abstract|case|catch|class|def|do|else|enum|extends|false|final|finally|for|forSome|given|if|implicit|import|lazy|match|new|null|object|override|package|private|protected|return|sealed|super|then|this|throw|trait|true|try|type|using|val|var|while|with|yield';
  var GROOVY_KW = 'pipeline|agent|any|stages|stage|steps|sh|environment|post|always|failure|success|when|branch|script|def|withCredentials|credentials|options|timeout|retry|parallel|node|echo|input|usernamePassword|string';

  function R(cls, src) { return [cls, src]; }
  var LANGS = {
    sql: [
      R('cm', '--[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', "'(?:[^'\\n]|'')*'"),
      R('id', '"[^"\\n]*"'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:' + SQL_KW + ')\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_$]*(?=\\s*\\()'),
      R('vr', '[:$@][A-Za-z0-9_]+|\\$[0-9]+|METADATA\\$[A-Z]+')
    ],
    python: [
      R('cm', '#[^\\n]*'),
      R('st', '[fFbBrR]{0,2}(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\')'),
      R('dc', '@[A-Za-z_][A-Za-z0-9_.]*'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:' + PY_KW + ')\\b'),
      R('bi', '\\b(?:' + PY_BI + ')\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()')
    ],
    yaml: [
      R('cm', '#[^\\n]*'),
      R('st', '"(?:[^"\\n])*"|\'(?:[^\'\\n])*\''),
      R('ky', '^[ \\t]*(?:-[ \\t]+)?[A-Za-z_][A-Za-z0-9_.\\-+]*(?=:)'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:' + YAML_KW + ')\\b')
    ],
    bash: [
      R('cm', '(?:^|\\s)#[^\\n]*'),
      R('st', '"(?:[^"\\n])*"|\'(?:[^\'\\n])*\''),
      R('fl', '(?:^|\\s)--?[A-Za-z][A-Za-z0-9\\-_]*'),
      R('vr', '\\$\\{?[A-Za-z_][A-Za-z0-9_]*\\}?'),
      R('kw', '\\b(?:' + BASH_KW + ')\\b'),
      R('fn', '^(?:[ \\t]*)(?:dbt|docker|git|airflow|pip|python|snowsql|snow|npm|make|terraform|liquibase|sqlfluff|schemachange|curl|aws|az|azcopy|func|bicep|pytest)\\b')
    ],
    json: [
      R('ky', '"[^"\\n]*"(?=\\s*:)'),
      R('st', '"(?:[^"\\\\\\n]|\\\\.)*"'),
      R('nu', '-?\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:true|false|null)\\b')
    ],
    docker: [
      R('cm', '#[^\\n]*'),
      R('st', '"(?:[^"\\n])*"|\'(?:[^\'\\n])*\''),
      R('kw', '^(?:' + DOCKER_KW + ')\\b'),
      R('vr', '\\$\\{?[A-Za-z_][A-Za-z0-9_]*\\}?')
    ],
    groovy: [
      R('cm', '//[^\\n]*'),
      R('st', '"(?:[^"\\n])*"|\'(?:[^\'\\n])*\''),
      R('kw', '\\b(?:' + GROOVY_KW + ')\\b'),
      R('nu', '\\b\\d+\\b')
    ],
    hcl: [
      R('cm', '#[^\\n]*|//[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', '"(?:[^"\\\\\\n]|\\\\.)*"'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:resource|variable|provider|module|output|locals|data|terraform|required_providers|for_each|count|true|false|null)\\b'),
      R('ky', '^[ \\t]*[A-Za-z_][A-Za-z0-9_]*(?=[ \\t]*=)'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()')
    ],
    tsql: [
      R('cm', '--[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', "N?'(?:[^'\\n]|'')*'"),
      R('id', '"[^"\\n]*"|\\[[^\\]\\n]*\\]'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:' + SQL_KW + '|' + TSQL_EXTRA + ')\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_$]*(?=\\s*\\()'),
      R('vr', '@@?[A-Za-z0-9_]+|#[A-Za-z0-9_]+')
    ],
    kql: [
      R('cm', '//[^\\n]*'),
      R('st', '@?\'(?:[^\'\\n])*\'|@?"(?:[^"\\n])*"'),
      R('nu', '\\b\\d+(?:\\.\\d+)?(?:ms|s|m|h|d)?\\b'),
      R('kw', '\\b(?:where|summarize|by|project|project-away|project-rename|extend|join|on|kind|inner|leftouter|rightouter|fullouter|leftanti|leftsemi|order|sort|asc|desc|take|limit|top|distinct|count|union|let|render|timechart|barchart|piechart|parse|mv-expand|evaluate|between|and|or|not|in|has|has_any|has_all|contains|startswith|endswith|matches|regex|datatable|print|materialize|invoke|as|with|nulls|first|last|isfuzzy|true|false|null)\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()'),
      R('vr', '\\|')
    ],
    bicep: [
      R('cm', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', "'''[\\s\\S]*?'''|'(?:[^'\\\\\\n]|\\\\.)*'"),
      R('dc', '@[A-Za-z_][A-Za-z0-9_.]*'),
      R('nu', '\\b\\d+(?:\\.\\d+)?\\b'),
      R('kw', '\\b(?:param|var|resource|module|output|targetScope|existing|import|metadata|type|func|for|in|if|true|false|null|string|int|bool|object|array|secure)\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()'),
      R('ky', '^[ \\t]*[A-Za-z_][A-Za-z0-9_]*(?=:)')
    ],
    java: [
      R('cm', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', '"""[\\s\\S]*?"""|"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\''),
      R('dc', '@[A-Za-z_][A-Za-z0-9_.]*'),
      R('nu', '\\b\\d[\\d_]*(?:\\.\\d+)?[LlDdFf]?\\b'),
      R('kw', '\\b(?:' + JAVA_KW + ')\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()')
    ],
    scala: [
      R('cm', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'),
      R('st', '\"\"\"[\\s\\S]*?\"\"\"|[sf]?\"(?:[^\"\\\\\\n]|\\\\.)*\"|\'(?:[^\'\\\\\\n]|\\\\.)\''),
      R('dc', '@[A-Za-z_][A-Za-z0-9_.]*'),
      R('nu', '\\b\\d[\\d_]*(?:\\.\\d+)?[LlDdFf]?\\b'),
      R('kw', '\\b(?:' + SCALA_KW + ')\\b'),
      R('fn', '[A-Za-z_][A-Za-z0-9_]*(?=\\s*[(\\[])')
    ],
    xml: [
      R('cm', '<!--[\\s\\S]*?-->'),
      R('st', '"[^"\\n]*"'),
      R('kw', '</?[A-Za-z_][A-Za-z0-9_.:-]*'),
      R('ky', '[A-Za-z_][A-Za-z0-9_.:-]*(?==)')
    ],
    text: []
  };
  LANGS.tf = LANGS.hcl;
  LANGS.jinja = LANGS.sql; /* dbt models: SQL + Jinja */
  LANGS.yml = LANGS.yaml;
  LANGS.sh = LANGS.bash;
  LANGS.dockerfile = LANGS.docker;
  LANGS.py = LANGS.python;

  var JINJA = /\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}|\{#[\s\S]*?#\}/g;
  var compiled = {};
  function getRe(lang) {
    if (!compiled[lang]) {
      var rules = LANGS[lang] || [];
      compiled[lang] = rules.length
        ? new RegExp(rules.map(function (r) { return '(' + r[1] + ')'; }).join('|'), (lang === 'sql' || lang === 'jinja' || lang === 'tsql') ? 'gim' : 'gm')
        : null;
    }
    return compiled[lang];
  }

  /* Returns an array of HTML strings, one per source line. */
  LAB.hl = function (code, lang) {
    lang = lang || 'text';
    var lines = [''];
    function push(cls, text) {
      var parts = text.split('\n');
      for (var i = 0; i < parts.length; i++) {
        if (i > 0) lines.push('');
        if (parts[i] === '') continue;
        var h = LAB.esc(parts[i]);
        lines[lines.length - 1] += cls ? '<span class="t-' + cls + '">' + h + '</span>' : h;
      }
    }
    function plain(text) {
      var re = getRe(lang);
      if (!re) { push(null, text); return; }
      re.lastIndex = 0;
      var last = 0, m;
      while ((m = re.exec(text))) {
        if (m[0] === '') { re.lastIndex++; continue; }
        if (m.index > last) push(null, text.slice(last, m.index));
        var rules = LANGS[lang], cls = null;
        for (var g = 1; g <= rules.length; g++) { if (m[g] !== undefined) { cls = rules[g - 1][0]; break; } }
        push(cls, m[0]);
        last = m.index + m[0].length;
      }
      if (last < text.length) push(null, text.slice(last));
    }
    var useJinja = lang === 'jinja' || lang === 'sql' || lang === 'yaml' || lang === 'yml';
    if (useJinja) {
      var pos = 0, mm;
      JINJA.lastIndex = 0;
      while ((mm = JINJA.exec(code))) {
        if (mm.index > pos) plain(code.slice(pos, mm.index));
        push('jj', mm[0]);
        pos = mm.index + mm[0].length;
      }
      if (pos < code.length) plain(code.slice(pos));
    } else {
      plain(code);
    }
    return lines;
  };
})();
