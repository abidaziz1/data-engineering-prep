/* A short work note that you write and keep: LAB.W.note. The scene gives the questions, and can add files that the lesson already has (README, data model, test evidence).
   What you write is saved in this browser with your progress, and becomes a Markdown file when you press Download. It is never sent and never counted. */
(function () {
  var LAB = (window.LAB = window.LAB || {}), W = LAB.W, esc = LAB.esc, md = LAB.md;
  function text(s, st) {
    var n = (st.notes || {})[s.id] || {};
    var out = '# ' + s.file.title + '\n\n' + s.fields.map(function (f) { return '## ' + f.h + '\n\n' + ((n[f.id] || '').trim() || '(not written yet)') + '\n'; }).join('\n');
    var more = typeof s.more === 'function' ? s.more(st) : s.more || '';
    return out + (more ? '\n' + more.trim() + '\n' : '');
  }
  LAB.noteText = text;
  W.note = {
    steps: function () { return 1; },
    say: function (s) { return s.say; },
    mood: function () { return 'happy'; },
    hint: function () { return 'Write as much or as little as you like.'; },
    render: function (box, s, i, A) {
      var all = A.state.notes || (A.state.notes = {}), n = all[s.id] || (all[s.id] = {});
      box.innerHTML = '<div class="notelab">' + (s.lead ? '<p class="sl-lead">' + md(s.lead) + '</p>' : '') + s.fields.map(function (f) {
        var id = 'n-' + s.id + '-' + f.id;
        return '<div class="nf"><label for="' + id + '">' + esc(f.h) + '</label><p id="' + id + '-d">' + md(f.t) + '</p><textarea id="' + id + '" data-f="' + f.id + '" rows="' + (f.rows || 2) + '" aria-describedby="' + id + '-d">' + esc(n[f.id] || '') + '</textarea></div>'; }).join('') +
        '<div class="sl-btns"><button type="button" class="btn-run" data-n="save">Download my note</button><button type="button" class="btn-sm" data-n="look">Show the whole file</button></div><p class="sl-state" role="status" aria-live="polite">' + (s.keep || 'Your words are saved in this browser only.') + '</p><pre class="sl-pre note-pre" tabindex="0" hidden></pre></div>';
      var pre = box.querySelector('.note-pre'), st = box.querySelector('.sl-state'), t;
      Array.prototype.forEach.call(box.querySelectorAll('[data-f]'), function (e) { e.oninput = function () { n[e.getAttribute('data-f')] = e.value; if (!pre.hidden) pre.textContent = text(s, A.state); clearTimeout(t); t = setTimeout(function () { A.save(); }, 400); }; });
      box.querySelector('[data-n="look"]').onclick = function () { pre.hidden = !pre.hidden; pre.textContent = text(s, A.state); this.textContent = pre.hidden ? 'Show the whole file' : 'Hide the file'; };
      box.querySelector('[data-n="save"]').onclick = function () {
        A.save();
        var u = URL.createObjectURL(new Blob([text(s, A.state)], { type: 'text/markdown' })), a = document.createElement('a');
        a.href = u; a.download = s.file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
        st.textContent = 'Saved as ' + s.file.name + '. Look in your downloads.';
      };
    }
  };
})();
