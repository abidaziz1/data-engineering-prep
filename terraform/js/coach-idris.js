/* Coach Idris, the coach of this course. The coach is registered here so that no shared file has to change.
   The drawing keeps the class names that shared/css/app.css animates: head, eyes, mood-*, mouth-open, mouth-closed, q, spark. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var SVG = [
    '<svg viewBox="0 0 240 250" class="coach-svg" role="img" aria-label="Coach Idris, your guide" data-mood="happy">',
    '<defs>',
    '<linearGradient id="idbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#CCFBF1"/><stop offset="1" stop-color="#5EEAD4"/></linearGradient>',
    '<clipPath id="idclip"><circle cx="120" cy="125" r="116"/></clipPath>',
    '</defs>',
    '<circle cx="120" cy="125" r="116" fill="url(#idbg)"/>',
    '<g clip-path="url(#idclip)">',
    /* body: a teal work shirt with a badge that shows a small plan: one plus, one change, one minus */
    '<path d="M4 252 C10 206 56 186 120 186 C184 186 230 206 236 252 Z" fill="#115E59" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M92 187 C96 204 108 212 120 212 C132 212 144 204 148 187 Z" fill="#F0FDFA" stroke="#0B1220" stroke-width="3"/>',
    '<rect x="160" y="204" width="36" height="34" rx="6" fill="#fff" stroke="#0B1220" stroke-width="2.5"/>',
    '<path d="M167 212 h8 M171 208 v8" stroke="#16A34A" stroke-width="3" stroke-linecap="round"/><path d="M180 212 h10" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>',
    '<path d="M167 221 q4 -4 8 0" fill="none" stroke="#D97706" stroke-width="3" stroke-linecap="round"/><path d="M180 221 h10" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>',
    '<path d="M167 230 h8" stroke="#DC2626" stroke-width="3" stroke-linecap="round"/><path d="M180 230 h10" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>',
    '</g>',
    '<g class="head">',
    '<path d="M103 156 L103 192 Q120 204 137 192 L137 156 Z" fill="#A9693F" stroke="#0B1220" stroke-width="3.5"/>',
    /* short curly hair drawn as overlapping rounds behind and above the face */
    '<g fill="#1C1917" stroke="#0B1220" stroke-width="3.5"><circle cx="78" cy="96" r="20"/><circle cx="92" cy="72" r="21"/><circle cx="118" cy="62" r="23"/><circle cx="146" cy="70" r="21"/><circle cx="162" cy="94" r="20"/><circle cx="72" cy="120" r="15"/><circle cx="168" cy="120" r="15"/></g>',
    '<ellipse cx="120" cy="118" rx="47" ry="54" fill="#C5824F" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M76 100 C80 74 100 66 120 68 C142 66 162 78 165 102 C150 90 136 92 124 86 C112 96 92 90 76 100 Z" fill="#1C1917" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/>',
    '<circle cx="86" cy="140" r="7" fill="#9F3A2A" opacity=".28"/><circle cx="154" cy="140" r="7" fill="#9F3A2A" opacity=".28"/>',
    '<g class="eyes">',
    '<ellipse cx="98" cy="126" rx="8" ry="9" fill="#fff" stroke="#0B1220" stroke-width="2.2"/><circle cx="100" cy="127" r="4.6" fill="#0B1220"/>',
    '<ellipse cx="142" cy="126" rx="8" ry="9" fill="#fff" stroke="#0B1220" stroke-width="2.2"/><circle cx="144" cy="127" r="4.6" fill="#0B1220"/>',
    '</g>',
    '<path d="M120 134 Q126 145 118 149" fill="none" stroke="#7C4A28" stroke-width="3.2" stroke-linecap="round"/>',
    '<g class="mood mood-happy">',
    '<path d="M84 104 Q98 96 112 102 M128 102 Q142 96 156 104" fill="none" stroke="#3B1A08" stroke-width="5.5" stroke-linecap="round"/>',
    '<path class="mouth-closed" d="M104 158 Q120 171 136 158" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '<g class="mouth-open"><path d="M102 156 Q120 182 138 156 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M110 168 Q120 175 130 168 Q120 163 110 168 Z" fill="#F87171"/></g>',
    '</g>',
    '<g class="mood mood-think">',
    '<path d="M84 98 Q98 90 112 98 M128 106 Q142 104 156 100" fill="none" stroke="#3B1A08" stroke-width="5.5" stroke-linecap="round"/>',
    '<path d="M106 162 Q120 160 136 156" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-cheer">',
    '<path d="M84 98 Q98 90 112 98 M128 98 Q142 90 156 98" fill="none" stroke="#3B1A08" stroke-width="5.5" stroke-linecap="round"/>',
    '<path d="M100 156 Q120 188 140 156 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M109 170 Q120 179 131 170 Q120 164 109 170 Z" fill="#F87171"/>',
    '</g>',
    '<g class="mood mood-oops">',
    '<path d="M84 108 Q98 104 112 95 M128 95 Q142 104 156 108" fill="none" stroke="#3B1A08" stroke-width="5.5" stroke-linecap="round"/>',
    '<path d="M106 166 Q120 154 134 166" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-wow">',
    '<path d="M84 96 Q98 88 112 96 M128 96 Q142 88 156 96" fill="none" stroke="#3B1A08" stroke-width="5.5" stroke-linecap="round"/>',
    '<ellipse cx="120" cy="164" rx="9" ry="11" fill="#7C2D12" stroke="#0B1220" stroke-width="3"/>',
    '</g>',
    '</g>',
    '<g class="extras">',
    '<text class="q" x="184" y="62" font-size="46" font-weight="800" fill="#0B1220" stroke="#fff" stroke-width="5" paint-order="stroke">?</text>',
    '<g class="spark"><path d="M200 70 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#F59E0B" stroke="#0B1220" stroke-width="2.5"/><path d="M36 100 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#2DD4BF" stroke="#0B1220" stroke-width="2"/></g>',
    '</g>',
    '<circle cx="120" cy="125" r="116" fill="none" stroke="#0B1220" stroke-width="6"/>',
    '</svg>'
  ].join('');

  LAB.coaches = LAB.coaches || {};
  LAB.coaches.idris = { name: 'Idris', svg: SVG };
})();
