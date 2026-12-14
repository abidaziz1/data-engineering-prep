/* Coach Theo, the coach of this course. The coach is registered here so that no shared file has to change.
   The drawing keeps the class names that shared/css/app.css animates: head, eyes, mood-*, mouth-open, mouth-closed, q, spark. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var SVG = [
    '<svg viewBox="0 0 240 250" class="coach-svg" role="img" aria-label="Coach Theo, your guide" data-mood="happy">',
    '<defs>',
    '<linearGradient id="thbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E0F2FE"/><stop offset="1" stop-color="#7DD3FC"/></linearGradient>',
    '<clipPath id="thclip"><circle cx="120" cy="125" r="116"/></clipPath>',
    '</defs>',
    '<circle cx="120" cy="125" r="116" fill="url(#thbg)"/>',
    '<g clip-path="url(#thclip)">',
    /* body: a navy hoodie with a badge that shows a stack of log lines under a table header */
    '<path d="M4 252 C10 206 56 186 120 186 C184 186 230 206 236 252 Z" fill="#0C4A6E" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M92 187 C96 204 108 212 120 212 C132 212 144 204 148 187 Z" fill="#075985" stroke="#0B1220" stroke-width="3"/>',
    '<path d="M110 210 L110 242 M130 210 L130 242" fill="none" stroke="#E0F2FE" stroke-width="3.5" stroke-linecap="round"/>',
    '<circle cx="172" cy="218" r="16" fill="#fff" stroke="#0B1220" stroke-width="2.5"/>',
    '<rect x="161" y="208" width="22" height="6" fill="#38BDF8" stroke="#0B1220" stroke-width="1.6"/>',
    '<path d="M162 220 H182 M162 226 H178" fill="none" stroke="#0B1220" stroke-width="1.8" stroke-linecap="round"/>',
    '</g>',
    '<g class="head">',
    '<path d="M103 156 L103 192 Q120 204 137 192 L137 156 Z" fill="#9A5F34" stroke="#0B1220" stroke-width="3.5"/>',
    /* the face, then a short beard with a clear patch for the mouth, then a knit hat with a band and a pompom */
    '<ellipse cx="120" cy="115" rx="49" ry="57" fill="#B97A4B" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M71 116 C70 168 92 192 120 192 C148 192 170 168 169 116 C160 138 146 146 120 146 C94 146 80 138 71 116 Z" fill="#2B1B10" stroke="#0B1220" stroke-width="3.5" stroke-linejoin="round"/>',
    '<ellipse cx="120" cy="161" rx="21" ry="12" fill="#B97A4B"/>',
    '<circle cx="86" cy="138" r="7" fill="#E8735A" opacity=".25"/><circle cx="154" cy="138" r="7" fill="#E8735A" opacity=".25"/>',
    '<path d="M66 100 C68 58 92 40 120 40 C148 40 172 58 174 100 C150 88 90 88 66 100 Z" fill="#0EA5E9" stroke="#0B1220" stroke-width="4" stroke-linejoin="round"/>',
    '<path d="M62 98 C90 84 150 84 178 98 L177 112 C150 98 90 98 63 112 Z" fill="#0369A1" stroke="#0B1220" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M84 56 L88 92 M104 46 L106 88 M136 46 L134 88 M156 56 L152 92" fill="none" stroke="#0284C7" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="120" cy="32" r="13" fill="#E0F2FE" stroke="#0B1220" stroke-width="3.5"/>',
    '<g class="eyes">',
    '<ellipse cx="98" cy="126" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="100" cy="127" r="4.8" fill="#0B1220"/>',
    '<ellipse cx="142" cy="126" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="144" cy="127" r="4.8" fill="#0B1220"/>',
    '</g>',
    '<path d="M120 134 Q127 145 118 149" fill="none" stroke="#7A4A25" stroke-width="3.2" stroke-linecap="round"/>',
    '<g class="mood mood-happy">',
    '<path d="M85 114 Q98 107 112 112 M128 112 Q142 107 155 114" fill="none" stroke="#1F1209" stroke-width="6" stroke-linecap="round"/>',
    '<path class="mouth-closed" d="M104 158 Q120 171 136 158" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '<g class="mouth-open"><path d="M102 156 Q120 182 138 156 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M110 168 Q120 175 130 168 Q120 163 110 168 Z" fill="#F87171"/></g>',
    '</g>',
    '<g class="mood mood-think">',
    '<path d="M85 108 Q98 99 112 107 M128 116 Q142 114 155 110" fill="none" stroke="#1F1209" stroke-width="6" stroke-linecap="round"/>',
    '<path d="M106 162 Q120 160 136 156" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-cheer">',
    '<path d="M85 108 Q98 99 112 107 M128 107 Q142 99 155 108" fill="none" stroke="#1F1209" stroke-width="6" stroke-linecap="round"/>',
    '<path d="M100 156 Q120 188 140 156 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M109 170 Q120 179 131 170 Q120 164 109 170 Z" fill="#F87171"/>',
    '</g>',
    '<g class="mood mood-oops">',
    '<path d="M85 118 Q98 114 112 105 M128 105 Q142 114 155 118" fill="none" stroke="#1F1209" stroke-width="6" stroke-linecap="round"/>',
    '<path d="M106 166 Q120 154 134 166" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-wow">',
    '<path d="M85 105 Q98 97 112 105 M128 105 Q142 97 155 105" fill="none" stroke="#1F1209" stroke-width="6" stroke-linecap="round"/>',
    '<ellipse cx="120" cy="164" rx="9" ry="11" fill="#7C2D12" stroke="#0B1220" stroke-width="3"/>',
    '</g>',
    '</g>',
    '<g class="extras">',
    '<text class="q" x="184" y="62" font-size="46" font-weight="800" fill="#0B1220" stroke="#fff" stroke-width="5" paint-order="stroke">?</text>',
    '<g class="spark"><path d="M200 70 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#F59E0B" stroke="#0B1220" stroke-width="2.5"/><path d="M36 100 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#38BDF8" stroke="#0B1220" stroke-width="2"/></g>',
    '</g>',
    '<circle cx="120" cy="125" r="116" fill="none" stroke="#0B1220" stroke-width="6"/>',
    '</svg>'
  ].join('');

  LAB.coaches = LAB.coaches || {};
  LAB.coaches.theo = { name: 'Theo', svg: SVG };
})();
