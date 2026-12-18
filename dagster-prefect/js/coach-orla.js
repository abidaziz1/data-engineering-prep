/* Coach Orla, the coach of this course. The coach is registered here so that no shared file has to change.
   The drawing keeps the class names that shared/css/app.css animates: head, eyes, mood-*, mouth-open, mouth-closed, q, spark. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var SVG = [
    '<svg viewBox="0 0 240 250" class="coach-svg" role="img" aria-label="Coach Orla, your guide" data-mood="happy">',
    '<defs>',
    '<linearGradient id="orbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDE9FE"/><stop offset="1" stop-color="#C4B5FD"/></linearGradient>',
    '<clipPath id="orclip"><circle cx="120" cy="125" r="116"/></clipPath>',
    '</defs>',
    '<circle cx="120" cy="125" r="116" fill="url(#orbg)"/>',
    '<g clip-path="url(#orclip)">',
    /* body: an indigo jacket over a light shirt, with a badge that shows three boxes joined by lines, the smallest picture of a graph of tasks */
    '<path d="M4 252 C10 206 56 186 120 186 C184 186 230 206 236 252 Z" fill="#312E81" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M92 187 C96 204 108 212 120 212 C132 212 144 204 148 187 Z" fill="#F5F3FF" stroke="#0B1220" stroke-width="3"/>',
    '<path d="M92 187 L106 236 L120 212 L134 236 L148 187" fill="#4338CA" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/>',
    '<circle cx="176" cy="220" r="16" fill="#fff" stroke="#0B1220" stroke-width="2.5"/>',
    '<path d="M169 215 L183 220 M169 225 L183 220" fill="none" stroke="#0B1220" stroke-width="1.8" stroke-linecap="round"/>',
    '<rect x="165" y="211" width="8" height="8" rx="1.5" fill="#A78BFA" stroke="#0B1220" stroke-width="1.6"/><rect x="165" y="221" width="8" height="8" rx="1.5" fill="#A78BFA" stroke="#0B1220" stroke-width="1.6"/><rect x="180" y="216" width="8" height="8" rx="1.5" fill="#F59E0B" stroke="#0B1220" stroke-width="1.6"/>',
    '</g>',
    '<g class="head">',
    '<path d="M103 156 L103 192 Q120 204 137 192 L137 156 Z" fill="#D58E63" stroke="#0B1220" stroke-width="3.5"/>',
    /* hair behind the face, then the face, then the fringe, a bun on top and a pencil through the bun */
    '<path d="M62 124 C54 72 84 34 120 34 C156 34 186 72 178 124 C176 150 168 162 160 168 L80 168 C72 162 64 150 62 124 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="4" stroke-linejoin="round"/>',
    '<ellipse cx="120" cy="118" rx="47" ry="54" fill="#EBB48A" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M71 112 C70 68 96 46 124 48 C150 50 170 70 169 112 C158 92 140 82 116 84 C96 86 80 96 71 112 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3.5" stroke-linejoin="round"/>',
    '<circle cx="120" cy="26" r="17" fill="#7C2D12" stroke="#0B1220" stroke-width="3.5"/>',
    '<path d="M92 24 L150 40" fill="none" stroke="#0B1220" stroke-width="9" stroke-linecap="round"/><path d="M92 24 L150 40" fill="none" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>',
    '<circle cx="86" cy="140" r="7" fill="#E8735A" opacity=".28"/><circle cx="154" cy="140" r="7" fill="#E8735A" opacity=".28"/>',
    '<g class="eyes">',
    '<ellipse cx="98" cy="126" rx="8" ry="9" fill="#fff" stroke="#0B1220" stroke-width="2.2"/><circle cx="100" cy="127" r="4.6" fill="#0B1220"/>',
    '<ellipse cx="142" cy="126" rx="8" ry="9" fill="#fff" stroke="#0B1220" stroke-width="2.2"/><circle cx="144" cy="127" r="4.6" fill="#0B1220"/>',
    '</g>',
    '<circle cx="98" cy="126" r="15" fill="#DDD6FE" opacity=".25" stroke="#0B1220" stroke-width="3.2"/><circle cx="142" cy="126" r="15" fill="#DDD6FE" opacity=".25" stroke="#0B1220" stroke-width="3.2"/>',
    '<path d="M113 124 Q120 119 127 124" fill="none" stroke="#0B1220" stroke-width="3"/><path d="M83 122 L72 118 M157 122 L168 118" fill="none" stroke="#0B1220" stroke-width="3" stroke-linecap="round"/>',
    '<path d="M120 134 Q126 145 118 149" fill="none" stroke="#A8693F" stroke-width="3.2" stroke-linecap="round"/>',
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
    '<g class="spark"><path d="M200 70 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#F59E0B" stroke="#0B1220" stroke-width="2.5"/><path d="M36 100 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#A78BFA" stroke="#0B1220" stroke-width="2"/></g>',
    '</g>',
    '<circle cx="120" cy="125" r="116" fill="none" stroke="#0B1220" stroke-width="6"/>',
    '</svg>'
  ].join('');

  LAB.coaches = LAB.coaches || {};
  LAB.coaches.orla = { name: 'Orla', svg: SVG };
})();
