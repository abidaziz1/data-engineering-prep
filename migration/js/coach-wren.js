/* Coach Wren, the coach of this course. The coach is registered here so that no shared file has to change.
   The drawing keeps the class names that shared/css/app.css animates: head, eyes, mood-*, mouth-open, mouth-closed, q, spark. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var SVG = [
    '<svg viewBox="0 0 240 250" class="coach-svg" role="img" aria-label="Coach Wren, your guide" data-mood="happy">',
    '<defs>',
    '<linearGradient id="wnbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FEF9C3"/><stop offset="1" stop-color="#FDE68A"/></linearGradient>',
    '<clipPath id="wnclip"><circle cx="120" cy="125" r="116"/></clipPath>',
    '</defs>',
    '<circle cx="120" cy="125" r="116" fill="url(#wnbg)"/>',
    '<g clip-path="url(#wnclip)">',
    /* body: a brown work jacket with a moving box badge */
    '<path d="M4 252 C10 206 56 186 120 186 C184 186 230 206 236 252 Z" fill="#A16207" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M92 187 C96 204 108 212 120 212 C132 212 144 204 148 187 Z" fill="#854D0E" stroke="#0B1220" stroke-width="3"/>',
    '<path d="M110 212 L108 244 M130 212 L132 244" fill="none" stroke="#FEF9C3" stroke-width="3.5" stroke-linecap="round"/>',
    '<circle cx="172" cy="216" r="15" fill="#fff" stroke="#0B1220" stroke-width="2.5"/>',
    '<path d="M163 211 L172 206 L181 211 L181 222 L172 227 L163 222 Z M163 211 L172 216 L181 211 M172 216 L172 227" fill="#FDE68A" stroke="#0B1220" stroke-width="2.2" stroke-linejoin="round"/>',
    '</g>',
    '<g class="head">',
    '<path d="M103 156 L103 192 Q120 204 137 192 L137 156 Z" fill="#9A6A3F" stroke="#0B1220" stroke-width="3.5"/>',
    /* short curly hair behind the face */
    '<path d="M62 146 C54 100 80 66 120 64 C160 66 186 100 178 146 C176 160 170 166 164 166 L164 128 L76 128 L76 166 C70 166 64 160 62 146 Z" fill="#3B2314" stroke="#0B1220" stroke-width="4" stroke-linejoin="round"/>',
    '<ellipse cx="120" cy="115" rx="49" ry="57" fill="#C68B59" stroke="#0B1220" stroke-width="4"/>',
    /* a mustard beanie with a fold and a pom-pom */
    '<path d="M64 98 C64 58 90 34 120 34 C150 34 176 58 176 98 C154 86 138 82 120 82 C102 82 86 86 64 98 Z" fill="#CA8A04" stroke="#0B1220" stroke-width="4" stroke-linejoin="round"/>',
    '<path d="M64 98 C86 84 154 84 176 98 L176 108 C154 96 86 96 64 108 Z" fill="#A16207" stroke="#0B1220" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M92 44 L96 80 M112 38 L114 80 M132 38 L130 80 M150 46 L146 80" fill="none" stroke="#A16207" stroke-width="3" stroke-linecap="round" opacity=".6"/>',
    '<circle cx="120" cy="30" r="12" fill="#FDE68A" stroke="#0B1220" stroke-width="3.5"/>',
    '<circle cx="86" cy="140" r="7" fill="#E8735A" opacity=".28"/><circle cx="154" cy="140" r="7" fill="#E8735A" opacity=".28"/>',
    '<g class="eyes">',
    '<ellipse cx="98" cy="124" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="100" cy="125" r="4.8" fill="#0B1220"/>',
    '<ellipse cx="142" cy="124" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="144" cy="125" r="4.8" fill="#0B1220"/>',
    '</g>',
    '<path d="M120 130 Q126 142 118 146" fill="none" stroke="#8E5E2E" stroke-width="3.2" stroke-linecap="round"/>',
    '<g class="mood mood-happy">',
    '<path d="M85 110 Q98 103 112 108 M128 108 Q142 103 155 110" fill="none" stroke="#0B1220" stroke-width="5" stroke-linecap="round"/>',
    '<path class="mouth-closed" d="M104 156 Q120 170 136 156" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '<g class="mouth-open"><path d="M102 154 Q120 182 138 154 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M110 166 Q120 173 130 166 Q120 161 110 166 Z" fill="#F87171"/></g>',
    '</g>',
    '<g class="mood mood-think">',
    '<path d="M85 104 Q98 95 112 103 M128 112 Q142 110 155 106" fill="none" stroke="#0B1220" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M106 160 Q120 158 136 154" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-cheer">',
    '<path d="M85 104 Q98 95 112 103 M128 103 Q142 95 155 104" fill="none" stroke="#0B1220" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M100 154 Q120 188 140 154 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3" stroke-linejoin="round"/><path d="M109 168 Q120 177 131 168 Q120 162 109 168 Z" fill="#F87171"/>',
    '</g>',
    '<g class="mood mood-oops">',
    '<path d="M85 114 Q98 110 112 101 M128 101 Q142 110 155 114" fill="none" stroke="#0B1220" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M106 164 Q120 152 134 164" fill="none" stroke="#0B1220" stroke-width="4.5" stroke-linecap="round"/>',
    '</g>',
    '<g class="mood mood-wow">',
    '<path d="M85 101 Q98 93 112 101 M128 101 Q142 93 155 101" fill="none" stroke="#0B1220" stroke-width="5" stroke-linecap="round"/>',
    '<ellipse cx="120" cy="162" rx="9" ry="11" fill="#7C2D12" stroke="#0B1220" stroke-width="3"/>',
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
  LAB.coaches.wren = { name: 'Wren', svg: SVG };
})();
