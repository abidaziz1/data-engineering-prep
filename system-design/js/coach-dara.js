/* Coach Dara, the coach of this course. The coach is registered here so that no shared file has to change.
   The drawing keeps the class names that shared/css/app.css animates: head, eyes, mood-*, mouth-open, mouth-closed, q, spark. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var SVG = [
    '<svg viewBox="0 0 240 250" class="coach-svg" role="img" aria-label="Coach Dara, your guide" data-mood="happy">',
    '<defs>',
    '<linearGradient id="drbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEDD5"/><stop offset="1" stop-color="#FDBA74"/></linearGradient>',
    '<clipPath id="drclip"><circle cx="120" cy="125" r="116"/></clipPath>',
    '</defs>',
    '<circle cx="120" cy="125" r="116" fill="url(#drbg)"/>',
    '<g clip-path="url(#drclip)">',
    /* body: a rust sweater with a badge that shows three boxes joined by arrows */
    '<path d="M4 252 C10 206 56 186 120 186 C184 186 230 206 236 252 Z" fill="#9A3412" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M92 187 C96 204 108 212 120 212 C132 212 144 204 148 187 Z" fill="#7C2D12" stroke="#0B1220" stroke-width="3"/>',
    '<path d="M112 212 L112 244 M128 212 L128 244" fill="none" stroke="#FFEDD5" stroke-width="3.5" stroke-linecap="round"/>',
    '<circle cx="172" cy="218" r="16" fill="#fff" stroke="#0B1220" stroke-width="2.5"/>',
    '<rect x="160" y="212" width="7" height="7" fill="#FDBA74" stroke="#0B1220" stroke-width="1.6"/><rect x="171" y="206" width="7" height="7" fill="#FDBA74" stroke="#0B1220" stroke-width="1.6"/><rect x="171" y="221" width="7" height="7" fill="#FDBA74" stroke="#0B1220" stroke-width="1.6"/>',
    '<path d="M167 215 L171 210 M167 216 L171 224" fill="none" stroke="#0B1220" stroke-width="1.6" stroke-linecap="round"/>',
    '</g>',
    '<g class="head">',
    '<path d="M103 156 L103 192 Q120 204 137 192 L137 156 Z" fill="#B5784A" stroke="#0B1220" stroke-width="3.5"/>',
    /* long dark hair behind the face, and a bun on top */
    '<path d="M60 150 C50 96 80 62 120 60 C160 62 190 96 180 150 C178 172 170 184 160 186 L160 128 L80 128 L80 186 C70 184 62 172 60 150 Z" fill="#1F1209" stroke="#0B1220" stroke-width="4" stroke-linejoin="round"/>',
    '<circle cx="120" cy="36" r="22" fill="#1F1209" stroke="#0B1220" stroke-width="4"/>',
    '<ellipse cx="120" cy="115" rx="49" ry="57" fill="#CF9262" stroke="#0B1220" stroke-width="4"/>',
    '<path d="M72 96 C76 70 98 58 120 58 C142 58 164 70 168 96 C150 80 138 76 120 76 C102 76 90 80 72 96 Z" fill="#1F1209" stroke="#0B1220" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M66 70 C86 60 154 60 174 70" fill="none" stroke="#C2410C" stroke-width="7" stroke-linecap="round"/>',
    '<circle cx="86" cy="140" r="7" fill="#E8735A" opacity=".28"/><circle cx="154" cy="140" r="7" fill="#E8735A" opacity=".28"/>',
    '<g class="eyes">',
    '<ellipse cx="98" cy="124" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="100" cy="125" r="4.8" fill="#0B1220"/>',
    '<ellipse cx="142" cy="124" rx="9" ry="10" fill="#fff" stroke="#0B1220" stroke-width="2.5"/><circle cx="144" cy="125" r="4.8" fill="#0B1220"/>',
    '</g>',
    '<g fill="none" stroke="#0B1220" stroke-width="3.2"><circle cx="98" cy="124" r="15"/><circle cx="142" cy="124" r="15"/><path d="M113 123 H127"/></g>',
    '<path d="M120 132 Q126 143 118 147" fill="none" stroke="#8E5E2E" stroke-width="3.2" stroke-linecap="round"/>',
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
  LAB.coaches.dara = { name: 'Dara', svg: SVG };
})();
