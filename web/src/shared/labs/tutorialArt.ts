// Static diagrams shared by the library covers and the standalone HTML canvases.
// Each arm follows three cubic curves from the web to the tip.
const curves = [
  [166, 104, 119, 119, 106, 75, 69, 69, 25, 62, 18, 108, 48, 108, 66, 108, 67, 88, 56, 93],
  [166, 112, 121, 151, 87, 105, 50, 140, 32, 157, 30, 153, 17, 154, 3, 155, 6, 176, 14, 176],
  [173, 113, 141, 124, 144, 165, 104, 177, 69, 188, 63, 158, 80, 155, 96, 152, 97, 168, 87, 167],
  [178, 116, 150, 134, 182, 161, 151, 181, 125, 196, 128, 211, 112, 208, 101, 206, 93, 192, 106, 193],
  [185, 116, 218, 141, 180, 166, 198, 193, 214, 214, 249, 208, 239, 193, 234, 186, 218, 191, 226, 197],
  [191, 114, 226, 118, 217, 167, 257, 177, 296, 187, 311, 152, 288, 149, 273, 147, 272, 162, 282, 161],
  [197, 111, 240, 144, 271, 98, 303, 128, 318, 142, 341, 130, 349, 140, 359, 153, 347, 167, 339, 161],
  [198, 104, 244, 112, 253, 58, 294, 54, 343, 49, 346, 95, 312, 96, 292, 97, 294, 77, 306, 82],
];

function octopusArm(c: number[], index: number) {
  const edge: string[] = [],
    inner: string[] = [],
    belly: string[] = [],
    ridge: string[] = [];
  let cups = "",
    distance = 0,
    lastX = c[0],
    lastY = c[1];
  const side = index < 4 ? -1 : 1;
  for (let i = 0; i <= 42; i++) {
    const k = Math.min(2, Math.floor(i / 14));
    const t = i / 14 - k,
      u = 1 - t;
    const axis = (start: number) => {
      const [a, , b, , d, , e] = c.slice(start, start + 7);
      return [
        a * u ** 3 + 3 * b * t * u * u + 3 * d * t * t * u + e * t ** 3,
        (b - a) * u * u + 2 * (d - b) * t * u + (e - d) * t * t,
      ];
    };
    const [x, dx] = axis(k * 6),
      [y, dy] = axis(k * 6 + 1);
    const radius = 0.48 + 14 * (1 - i / 42) ** 1.55;
    const normal = (side * radius) / Math.hypot(dx, dy);
    const point = (fraction: number) =>
      [
        Math.round((x - dy * normal * fraction) * 10) / 10,
        Math.round((y + dx * normal * fraction) * 10) / 10,
      ].join(" ");
    edge.push(point(-1));
    if (i % 2 === 0) ridge.push(point(-0.65));
    if (i % 2 === 0) inner.push(point(0.48 + 0.32 * Math.cos(i * 0.34 + index)));
    if (i % 2 === 0) belly.push(point(1));
    distance += Math.hypot(x - lastX, y - lastY);
    lastX = x;
    lastY = y;
    if (i > 5 && radius > 1.3 && distance > radius * 0.73) {
      const size = Math.round(radius * 2.7) / 10;
      cups += `<use xlink:href="#cup" transform="translate(${point(0.84)}) rotate(${Math.round((Math.atan2(dy, dx) * 180) / Math.PI)}) scale(${size})"/>`;
      distance = 0;
    }
  }
  const ribbon = (a: string[], b: string[]) => `M${a.join(" ")} ${[...b].reverse().join(" ")}Z`;
  const line = `M${c[0]} ${c[1]}C${c.slice(2).join(" ")}`;
  return {
    skin: `<g stroke-linejoin="round">
      <path d="${ribbon(edge, belly)}" fill="url(#underside)" stroke="#612337" stroke-width=".65"/>
      <g fill="url(#armSkin)"><path id="limb${index}" d="${ribbon(edge, inner)}"/></g>
      <use xlink:href="#limb${index}" fill="url(#flecks)" opacity=".55"/>
      <path d="${ribbon(edge, ridge)}" fill="#ffda91" opacity=".34"/>${cups}</g>`,
    signal: `<g class="arm a${index}" stroke-linecap="round" fill="none">
      <path class="outline" d="${line}" pathLength="100" stroke="#10475c" stroke-width="3.4" opacity="0"/>
      <path class="nerve" d="${line}" pathLength="100" stroke="#5bffdb" stroke-width="1.85" opacity="0"/>
      <path class="pulse" d="${line}" pathLength="100" stroke="#fff" stroke-dasharray="3 110" stroke-width="2.4" opacity="0"/></g>`,
  };
}
const arms = curves.map(octopusArm);

export const octopusArt = `<svg viewBox="0 0 360 218" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true">
<defs>
<radialGradient id="skin" cx=".34" cy=".2" r=".78"><stop stop-color="#ffbf78"/><stop offset=".48" stop-color="#d86842"/><stop offset=".83" stop-color="#832d34"/><stop offset="1" stop-color="#47182c"/></radialGradient>
<linearGradient id="armSkin" x2="0" y2="1"><stop stop-color="#fc9962"/><stop offset=".43" stop-color="#b74432"/><stop offset=".7" stop-color="#822339"/><stop offset="1" stop-color="#e66f48"/></linearGradient>
<linearGradient id="underside" x2="0" y2="1"><stop stop-color="#ac534e"/><stop offset=".7" stop-color="#ffc0a0"/><stop offset="1" stop-color="#b74548"/></linearGradient>
<radialGradient id="sea" cx=".34" cy="0" r=".95"><stop stop-color="#378997"/><stop offset=".55" stop-color="#115067"/><stop offset="1" stop-color="#061827"/></radialGradient>
<linearGradient id="sand" x2=".15" y2="1"><stop stop-color="#123447"/><stop offset="1" stop-color="#336166"/></linearGradient>
<radialGradient id="shadow"><stop stop-color="#001020"/><stop offset="1" stop-color="#001020" stop-opacity="0"/></radialGradient>
<radialGradient id="iris"><stop stop-color="#f6ad4d"/><stop offset=".65" stop-color="#f9d496"/><stop offset=".87" stop-color="#97602a"/><stop offset="1" stop-color="#401628"/></radialGradient>
<pattern id="flecks" width="31" height="23" patternUnits="userSpaceOnUse" patternTransform="rotate(21) scale(.71)">
<path fill="#651529" opacity=".64" d="M2 5Q0 1 5 2T8 6T2 5M14 9q6 -4 5 2t-5 -2M24 16q-4 0 -3 3t7 1t-4 -4M8 16q4 -2 5 1t-4 2Z"/>
<path stroke="#802336" stroke-width="1.6" stroke-linecap="round" d="M1 15h.8M4 20h1M13 5h.2M21 5h1M25 9h.1M7 10h1M17 16h.4M15 22h1M26 3h.7"/>
<path stroke="#ffd28c" stroke-width="1.4" stroke-linecap="round" d="M2 9h1M10 3h1M20 14h2M8 21h1M29 12h1M4 14h.1M22 3h.8"/>
<path fill="#ffdfaa" d="M9 10q5 -3 4 1t-4 -1M22 8q-2 2 -1 4t3 -2Z"/></pattern>
<g id="cup"><ellipse cy=".16" rx="1" ry=".87" fill="#792b35"/><ellipse rx="1" ry=".78" fill="#ffd7b1"/><ellipse rx=".63" ry=".47" fill="#a24b49"/><ellipse cy=".16" rx=".45" ry=".26" fill="#e99171"/></g>
</defs>
<rect width="360" height="218" fill="url(#sea)"/>
<path fill="#9cead9" opacity=".055" d="M74 0H120L8 158H0V130ZM132 0H149L55 162H26ZM170 0H214L162 180H67Z"/>
<path fill="#0c3041" d="M0 80Q20 78 30 113T108 127T272 114Q299 115 308 90T360 68V218H0Z"/>
<path fill="url(#sand)" d="M0 133Q62 126 86 137T198 140T360 124V218H0Z"/>
<path fill="#091e30" opacity=".54" d="M0 141Q26 117 12 82Q33 115 14 150Q32 132 34 125Q36 142 12 157H0ZM360 132Q329 118 347 73Q338 113 360 116Z"/>
<ellipse cx="176" cy="161" rx="178" ry="55" fill="url(#shadow)"/>
<path fill="#8fc2b7" opacity=".24" d="M0 201q19 -9 36 -1q-18 -3 -36 5M33 176q14 -4 22 2q-8 -3 -22 0M290 203q24 -12 54 0q-31 -6 -54 3M245 187q14 -4 24 1ZM138 213q19 -8 42 -3Z"/>
<g fill="#93cec7" opacity=".45">${Array.from({ length: 38 }, (_, i) => `<circle cx="${(i * 137) % 360}" cy="${(i * i * 31 + 19) % 215}" r=".${4 + (i % 6)}"/>`).join("")}</g>
${arms.map((a) => a.skin).join("")}
<g fill="url(#skin)"><path id="mantle" d="M149 87C160 67 131 48 148 24C163 2 203 4 214 27C225 52 205 66 212 87Q181 104 149 87"/></g>
<use xlink:href="#mantle" fill="url(#flecks)" opacity=".60"/>
<path fill="#ffe4a3" opacity=".55" d="M147 46Q146 15 181 12Q151 20 147 46"/>
<g fill="url(#skin)"><path id="web" d="M143 85Q151 69 163 75Q178 79 199 73Q214 72 217 85Q219 102 247 83Q225 107 246 121Q222 119 232 147Q206 121 201 152Q182 128 165 153Q160 124 134 153Q150 118 111 123Q135 107 110 86Q141 105 143 85"/></g>
<use xlink:href="#web" fill="url(#flecks)" opacity=".51"/>
<path fill="#5f192d" opacity=".58" d="M121 119Q149 109 154 101Q144 112 143 124ZM145 138Q160 122 165 104Q164 122 164 145Q160 128 145 138M177 107Q184 132 192 137Q179 130 171 141ZM201 145Q200 117 194 106Q200 118 220 132Q202 119 201 145M208 104Q226 117 241 118Q224 116 222 126Z"/>
${arms.map((a) => a.signal).join("")}
<path class="sight" fill="none" stroke="#ffea82" stroke-width="1.9" stroke-dasharray="5 3" opacity="0"/>
<path class="links" fill="none" stroke="#5bffdb" stroke-width="2" opacity="0"/>
${[150, 210]
  .map(
    (x) => `<g transform="translate(${x} 84) rotate(${x < 180 ? 8 : -8})">
<path fill="url(#skin)" d="M-14 3Q-16 -11 -6 -14Q9 -19 15 0Q15 12 0 13T-14 3"/>
<path fill="#491424" d="M-12 0Q-5 -16 11 -4Q14 5 6 8Q-10 12 -12 0"/>
<ellipse rx="10" ry="7.5" fill="url(#iris)"/>
<g class="pupil"><path fill="#100f1a" d="M-9 0Q-7 -3 -2 -2Q4 -1 8 -2Q11 2 6 2Q-4 4 -9 0"/></g>
<path fill="#fac080" d="M-12 -3Q-6 -15 12 -5Q-4 -11 -12 -3M-10 5Q-2 12 10 5Q0 15 -10 5"/>
<ellipse cx="-4" cy="-2" rx="2.1" ry=".9" fill="#fff9cd"/></g>`,
  )
  .join("")}
<circle class="center" cx="180" cy="92" r="5" stroke="#fef9dd" stroke-width="1.4" fill="#135769"/>
<defs>
<radialGradient id="stoneLight" cx=".28" cy=".2" r=".8"><stop stop-color="#b6c3b9"/><stop offset=".64" stop-color="#768e94"/><stop offset="1" stop-color="#334959"/></radialGradient>
<radialGradient id="shell" cx=".4" cy=".24" r=".84"><stop stop-color="#ffd976"/><stop offset=".55" stop-color="#dc7830"/><stop offset="1" stop-color="#813019"/></radialGradient>
</defs>
<g class="stone" opacity="0">
<ellipse cy="10" rx="18" ry="3" opacity=".36" fill="#041e2a"/>
<path fill="url(#stoneLight)" d="M-16 7Q-16 -9 -6 -11Q8 -17 15 0Q20 11 4 11H-11Z"/>
<path fill="#d7e8d0" opacity=".55" d="M-13 1Q-8 -14 5 -10L-1 -8L-5 -7Z"/>
<path fill="none" stroke="#bfd3cc" opacity=".65" d="M-14 4Q-4 0 1 -6L8 -8M-10 8L4 2L8 3L14 0"/>
</g>
<g class="crab" opacity="0" stroke-linejoin="round" stroke-linecap="round">
${[-1, 1]
  .map(
    (side) => `<g transform="scale(${side} 1)">
<path fill="none" stroke="#e89848" stroke-width="1.7" d="M8 0L17 -2L21 3M7 2L16 3L20 9M6 4L13 7L15 12M4 5L8 10L8 14M8 -2L15 -5L16 -9"/>
<path fill="url(#shell)" stroke="#ffbf64" stroke-width=".6" d="M16 -8Q11 -10 14 -16L16 -12L21 -17Q23 -9 16 -8Z"/>
</g>`,
  )
  .join("")}
<path fill="url(#shell)" stroke="#ffaf59" stroke-width=".8" d="M-11 -3Q0 -10 11 -3L10 2L6 6Q0 9 -6 6L-10 2Z"/>
<path fill="none" stroke="#ffe0a2" d="M-8 -2Q-3 -5 1 -4M5 -3L7 -2"/>
<g fill="#242332" stroke="#f8c677" stroke-width=".7"><circle cx="-5" cy="-6" r="1.6"/><circle cx="5" cy="-6" r="1.6"/></g></g>
</svg>`;

export const memoryArt = `<svg viewBox="0 0 360 218" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<rect width="360" height="218" fill="#1e2146"/>
${[35, 63, 90].map((r) => `<circle cx="180" cy="109" r="${r}" fill="none" stroke="#646698" stroke-dasharray="2 5"/>`).join("")}
${[
  [82, 61],
  [105, 168],
  [248, 44],
  [284, 147],
  [49, 122],
  [221, 178],
  [307, 83],
  [154, 35],
]
  .map(
    ([x, y], i) =>
      `<g class="branch b${i}"><path d="M180 109 Q${x} 110 ${x} ${y}" stroke="#9395eb" stroke-width="2" fill="none"/><circle cx="${x}" cy="${y}" r="16" fill="#454680"/><circle cx="${x}" cy="${y}" r="9" fill="#c7bfff"/></g>`,
  )
  .join("")}
<circle cx="180" cy="109" r="26" fill="#f69761" opacity=".22"/><circle cx="180" cy="109" r="16" fill="#ffb571"/></svg>`;
