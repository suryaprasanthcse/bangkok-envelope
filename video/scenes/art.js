/* global document, window */

const accent = '#75ebc1';
const muted = '#72958e';
const pattern = `
  <defs>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="1.2" fill="${muted}" opacity=".36"/>
    </pattern>
    <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      <path d="M0 0 V14" stroke="${accent}" stroke-width="3" opacity=".55"/>
    </pattern>
    <marker id="arrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto-start-reverse">
      <path d="M0 0 L7 3.5 L0 7 Z" fill="${accent}"/>
    </marker>
  </defs>
  <rect x="26" y="43" width="1548" height="678" rx="16" fill="url(#grid)"/>`;

function path(d, stroke = accent, extra = '') {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="3" ${extra}/>`;
}

function rect(x, y, w, h, fill, stroke = muted, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="2" ${extra}/>`;
}

function text(x, y, value, size = 39, extra = '') {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="620" ${extra}>${value}</text>`;
}

function poly(points, fill, stroke = accent, extra = '') {
  return `<polygon points="${points.map((point) => point.join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" ${extra}/>`;
}

function project(x, y, z = 0) {
  return [370 + 2.10 * x + 1.35 * y, 510 + .56 * x - .53 * y - 1.65 * z];
}

function plate(x0, x1, y0, y1, z = 0, fill = '#1d5147', stroke = accent, extra = '') {
  return poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => project(x, y, z)), fill, stroke, extra);
}

function dim(d) {
  return path(d, accent, 'marker-start="url(#arrow)" marker-end="url(#arrow)"');
}

function envelope(step, transition = 1, layers = false) {
  // Distances here are diagram coordinates. Step caps progressively constrain the same example solid.
  const targets = [
    [0, 295, 0, 235, 215, 0, 215, 215],
    [0, 295, 24, 235, 215, 0, 215, 215],
    [0, 295, 52, 235, 215, 0, 215, 215],
    [24, 274, 52, 215, 215, 0, 215, 215],
    [24, 274, 52, 215, 171, 0, 215, 215],
    [24, 274, 52, 215, 171, .70, 42, 215],
    [24, 274, 52, 215, 171, .70, 42, 83],
    [24, 274, 52, 215, 171, .70, 42, 83],
    [24, 274, 52, 215, 171, .70, 42, 83],
  ];
  const current = targets[step];
  const previous = targets[Math.max(0, step - 1)];
  const [x0, x1, y0, y1, roof, slope, intercept, flank] = current.map(
    (value, index) => previous[index] + (value - previous[index]) * transition,
  );
  const split = 185;
  const h = (y, limit) => Math.min(roof, intercept + slope * y, limit);
  const ground = plate(-42, 337, -65, 273, 0, '#203133', muted, 'opacity=".68"');
  const road = plate(-42, 337, -65, -18, 0, '#314444', muted, 'opacity=".96"');
  const plot = plate(0, 295, 0, 235, 0, 'none', accent, 'stroke-dasharray="8 9" opacity=".7"');
  const strips = step >= 1 ? plate(0, 295, 0, y0, 0, 'url(#hatch)', 'none', 'opacity=".7"') : '';
  const edges = step >= 6 ? [[x0, split, roof], [split, x1, flank]] : [[x0, x1, roof]];
  const solids = edges.map(([a, b, limit]) => {
    const breakY = (Math.min(roof, limit) - intercept) / slope;
    const y = slope && breakY > y0 && breakY < y1 ? [y0, breakY, y1] : [y0, y1];
    const roofFace = [...y.map((p) => project(a, p, h(p, limit))), ...[...y].reverse().map((p) => project(b, p, h(p, limit)))];
    const front = poly([project(a, y0), project(b, y0), project(b, y0, h(y0, limit)), project(a, y0, h(y0, limit))], '#24635a');
    const side = b === x1
      ? poly([project(b, y0), ...y.map((p) => project(b, p, h(p, limit))), project(b, y1)], '#224542')
      : '';
    const upper = poly(roofFace, limit < roof ? '#357e6b' : '#55ac92');
    return side + front + upper;
  }).join('');
  const ledge = step >= 6 ? poly([
    project(split, y0, h(y0, flank)), project(split, y1, h(y1, flank)),
    project(split, y1, h(y1, roof)), project(split, y0, h(y0, roof)),
  ], '#31685d') : '';
  const fill = step === 7 ? plate(0, 295, 0, 235, 74, '#75ebc133', accent, 'stroke-dasharray="9 7"')
    + plate(x0, x1, y0, y1, 1, 'url(#hatch)') : '';
  const floors = layers ? [24, 49, 70, 88, 108, 127].map((z) => {
    const start = Math.max(y0, (z - intercept) / slope);
    return plate(x0, z <= flank ? x1 : split, start, y1, z, 'none', '#c0f8df', 'stroke-dasharray="8 7" opacity=".62"');
  }).join('') : '';
  return ground + road + plot + strips + solids + ledge + fill + floors;
}

function floors() {
  return plate(-18, 295, -6, 225, 0, '#203637') +
    [35, 80, 125, 170].map((z) => plate(33, 261, 21, 201, z, '#3f8b79')).join('');
}

function openSpace() {
  return rect(543, 170, 515, 435, 'url(#hatch)', accent) +
    rect(641, 251, 322, 258, '#274b46', accent) +
    path('M672 299 H928 M672 344 H928 M672 389 H928 M672 434 H928', muted);
}

function setback(corner = false) {
  return rect(510, 125, 600, 410, '#203637') +
    rect(598, 184, 408, 278, '#377d6d', accent) +
    rect(510, 541, 600, 108, '#314444') +
    path('M481 592 H1138', muted, 'stroke-dasharray="13 9"') +
    path('M481 540 H1138', accent) +
    dim('M779 469 V589') + dim('M850 469 V534') +
    (corner ? rect(400, 125, 105, 524, '#314444') + path('M507 120 V648', accent) + dim('M514 335 H591') : '');
}

function elevation(high = false) {
  const road = rect(343, 553, 274, 53, '#354747');
  const massing = high
    ? rect(675, 233, 377, 320, '#347869', accent) +
      [286, 339, 392, 445, 498].map((y) => path(`M675 ${y} H1052`, muted)).join('') +
      dim('M616 244 V543') + path('M598 233 H675 M598 554 H675', muted, 'stroke-dasharray="7 7"')
    : poly([[617, 553], [617, 444], [1125, 218], [1125, 553]], '#347869') +
      path('M343 553 L1256 150', accent, 'stroke-dasharray="12 9"') +
      dim('M356 624 H1107') + dim('M1170 227 V542');
  return road + massing + path('M320 553 H1268', muted);
}

function pages(mark = 'ไทย') {
  return rect(490, 178, 425, 410, '#253737') + rect(603, 145, 425, 410, '#263e3b') +
    rect(715, 112, 425, 410, '#284843', accent) +
    text(763, 245, mark, 75, 'lang="th"') +
    [302, 347, 392, 437].map((y) => path(`M766 ${y} H${y === 437 ? 985 : 1081}`, muted)).join('');
}

function map(showStrip = false) {
  const bank = 'M375 58 C630 130 416 254 520 325 S700 501 475 694';
  const side = path(bank, '#3e8174', 'style="stroke-width:155" opacity=".45"');
  const region = path('M550 117 L793 111 856 175 1035 246 1144 412 1097 566 840 623 690 581 578 607 618 522 640 453 602 365 527 291 527 221 Z', accent, 'style="fill:#254741"');
  const lines = path('M531 233 L977 250 1120 408 M587 347 L1058 338 M640 454 L1085 493 M669 155 L711 621 M833 158 L876 610 M962 221 L1003 580', muted, 'opacity=".72"');
  return side + region + lines + (showStrip
    ? path('M549 129 L528 220 527 291 602 365 640 453 618 522 578 607', accent, 'style="stroke-width:16"') + text(740, 304, 'ย.8-18', 50)
    : rect(747, 361, 80, 62, '#75ebc1', '#c0f8df') + path('M747 426 L854 438', accent));
}

function cards(values) {
  const w = 255;
  const spacing = 288;
  const x0 = (1600 - w - (values.length - 1) * spacing) / 2;
  return values.map((value, i) => {
    const x = x0 + i * spacing;
    return rect(x, 250, w, 243, '#253e3a', i === 0 ? accent : muted)
      + text(x + w / 2, 389, value, value.length > 6 ? 31 : 51, 'text-anchor="middle"');
  }).join('');
}

function art(visual, transition) {
  if (/^e\d$/.test(visual)) {
    const step = Number(visual[1]);
    return envelope(step, transition, step === 8);
  }
  switch (visual) {
    case 'question': return envelope(8, 1, true);
    case 'dimensions': return envelope(3) + dim('M560 285 V623') + dim('M790 738 L1230 632');
    case 'documents': return pages();
    case 'far': return floors();
    case 'open': return openSpace();
    case 'setback': return setback();
    case 'plane': return elevation();
    case 'high': return elevation(true);
    case 'envelope': return envelope(8, 1, true);
    case 'plan': return pages('ผังเมือง');
    case 'site': return map();
    case 'types': return `<g transform="translate(130 155) scale(.58)">${floors()}</g><g transform="translate(650 160) scale(.60)">${envelope(5)}</g>`;
    case 'yaml': return pages('YAML');
    case 'quote': return pages('ไม่เกิน 6 : 1') + path('M1037 404 l25 28 56 -61', accent, 'style="stroke-width:7"');
    case 'status': return cards(['V', 'I', 'A']);
    case 'research': return pages();
    case 'agents': return cards(['Claude', 'Codex']);
    case 'gates': return rect(453, 240, 298, 260, '#347869', accent) +
      poly([[854, 240], [1147, 240], [1147, 350], [994, 350], [994, 500], [854, 500]], '#347869');
    case 'special': return map(true);
    case 'access': return rect(491, 128, 612, 453, '#253c39') +
      rect(481, 584, 632, 68, '#354747') + rect(699, 173, 359, 243, '#347869', accent) +
      rect(566, 173, 111, 417, 'url(#hatch)', accent);
    case 'precision': return cards(['FAR', '×', 'Plot area']);
    case 'width': return setback() + dim('M1117 547 V643');
    case 'corner': return setback(true);
    case 'parking': return rect(526, 164, 551, 440, '#253a38') +
      [560, 687, 814, 941].map((x) => rect(x, 213, 98, 167, '#347869', accent)).join('') +
      path('M559 484 H1041', muted, 'stroke-dasharray="10 12"');
    case 'limits': return envelope(8);
    case 'end': return envelope(8, 1, true);
    default: throw new Error('Unknown artwork: ' + visual);
  }
}

window.renderScene = ({ section, visual, caption, progress, transition, demoUrl }) => {
  const frame = document.querySelector('#frame');
  frame.className = demoUrl ? 'demo' : visual === 'end' ? 'end' : '';
  document.querySelector('#section').textContent = section === 'End' || section === 'Problem'
    ? 'Bangkok ย.8 development envelope'
    : section === 'Envelope' ? 'Envelope · schematic' : section;
  document.querySelector('#caption').textContent = caption;
  document.querySelector('#timeline div').style.width = `${progress * 100}%`;
  if (!demoUrl) {
    document.querySelector('#art').innerHTML = pattern + art(visual, transition);
    return;
  }
  if (!frame.querySelector('iframe')) {
    const app = document.createElement('iframe');
    app.title = 'Bangkok envelope tool live capture';
    app.src = demoUrl;
    frame.append(app);
  }
};
