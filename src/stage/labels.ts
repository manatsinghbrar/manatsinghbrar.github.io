// The words and faces printed on props: one canvas, four cells wide, used as a texture.
const CELL = { w: 512, h: 256 };
const INK = '#14161b';

const NAMES = [
  'happy', 'happy-blink', 'calm', 'calm-blink', 'focus', 'focus-blink', 'surprise', 'surprise-blink', 'strain', 'hair', 'shirt', 'sleeve',
  'table', 'rows', 'store', 'stream', 'before', 'after',
  'flow0', 'flow1', 'flow2', 'flow3', 'flow4', 'code0', 'code1', 'code2', 'code3', 'code4', 'code5',
  'year0', 'year1', 'year2', 'post0', 'post1', 'post2', 'post3', 'mail', 'crate',
  'stack0', 'stack1', 'stack2', 'stack3', 'stack4', 'riyadh',
] as const;
export type Label = (typeof NAMES)[number];
export type Mood = 'happy' | 'calm' | 'focus' | 'surprise' | 'strain';
/** What the renderer wants: 1-based, 0 means no label. */
export const labelIndex = (name?: Label) => (name ? NAMES.indexOf(name) + 1 : 0);

/** Draws every label. `posts` are the article titles, read from the page. */
export function drawLabels(canvas: HTMLCanvasElement, posts: string[]) {
  canvas.width = CELL.w * 4;
  canvas.height = CELL.h * Math.ceil(NAMES.length / 4);
  const c = canvas.getContext('2d');
  if (!c) return;

  /** `aspect` is width / height of the face this lands on, so nothing comes out stretched. */
  const cell = (name: Label, aspect: number, draw: (w: number, h: number) => void) => {
    const i = NAMES.indexOf(name);
    const w = CELL.h * aspect;
    c.save();
    c.translate((i % 4) * CELL.w, Math.floor(i / 4) * CELL.h);
    c.beginPath(); c.rect(0, 0, CELL.w, CELL.h); c.clip();
    c.scale(CELL.w / w, 1);
    c.lineCap = 'round'; c.lineJoin = 'round';
    draw(w, CELL.h);
    c.restore();
  };
  const font = (size: number, weight = 750) => { c.font = `${weight} ${size}px 'Mona Sans', system-ui, sans-serif`; };
  const text = (name: Label, aspect: number, lines: string[], size: number, color: string) => cell(name, aspect, (w, h) => {
    font(size); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((line, i) => c.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.08, w * 0.94));
  });

  const HAIR = '#1c1719';
  const face = (name: Label, mood: Mood, shut = false) => cell(name, 0.8, (w, h) => {
    const mid = w / 2;
    // Stubble: a light shadow along the jaw. Any denser and he looks well past his twenties.
    const jaw = c.createRadialGradient(mid, 112, 78, mid, 112, 142);
    jaw.addColorStop(0, 'rgb(38 27 25 / 0)'); jaw.addColorStop(0.45, 'rgb(38 27 25 / 0.14)'); jaw.addColorStop(1, 'rgb(38 27 25 / 0.42)');
    c.fillStyle = jaw; c.fillRect(0, 118, w, h - 118);
    c.fillStyle = 'rgb(84 42 28 / 0.2)'; c.beginPath(); c.ellipse(mid, 157, 21, 4, 0, 0, 7); c.fill(); // under the nose

    const [drop, tilt] = { happy: [-7, -4], calm: [-6, -3], focus: [-2, 1], surprise: [-16, -3], strain: [3, 6] }[mood]; // brows: lower, inner ends down
    for (const side of [-1, 1]) {
      const at = (x: number) => mid + side * x;
      c.fillStyle = HAIR; // low, thick and nearly flat, thinning past the arch
      c.beginPath(); c.moveTo(at(14), 87 + drop + tilt); c.quadraticCurveTo(at(34), 79 + drop, at(50), 79 + drop); c.quadraticCurveTo(at(70), 81 + drop, at(80), 98 + drop - tilt);
      c.quadraticCurveTo(at(66), 89 + drop, at(50), 89 + drop); c.quadraticCurveTo(at(34), 89 + drop, at(16), 95 + drop + tilt); c.quadraticCurveTo(at(10), 92 + drop + tilt, at(14), 87 + drop + tilt); c.fill();

      const [x, y] = [at(46), 113];
      c.strokeStyle = HAIR; c.lineWidth = 4.5;
      if (mood === 'strain') { c.beginPath(); c.moveTo(at(62), 102); c.lineTo(at(34), 112); c.lineTo(at(62), 121); c.stroke(); continue; }
      if (shut) { c.beginPath(); c.moveTo(x - 20, y + 1); c.quadraticCurveTo(x, y + 9, x + 20, y + 1); c.stroke(); continue; }
      const [up, low] = { happy: [14, 8], calm: [14, 9], focus: [11, 8], surprise: [17, 13] }[mood]; // almond: how far each lid is from the middle
      const lids = () => { c.beginPath(); c.moveTo(x - 21, y + 2); c.quadraticCurveTo(x, y - up * 1.9, x + 21, y + 2); c.quadraticCurveTo(x, y + low * 1.9, x - 21, y + 2); };
      c.save(); lids(); c.clip();
      c.fillStyle = '#f7f1ea'; c.fillRect(x - 24, y - 30, 48, 60);
      c.fillStyle = '#3a2015'; c.beginPath(); c.arc(x, y - 1, 12.5, 0, 7); c.fill();
      c.fillStyle = '#120b09'; c.beginPath(); c.arc(x, y - 0.5, 5.5, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 4, y - 5, 3.2, 0, 7); c.fill();
      c.restore();
      c.beginPath(); c.moveTo(x - 22, y + 2); c.quadraticCurveTo(x, y - up * 1.9, x + 22, y + 2); c.stroke();
    }

    // Moustache: short and soft, parted under the nose, down past the corners of the mouth. Stacked shapes, for a soft edge.
    const wide = mood === 'happy' ? 50 : mood === 'surprise' ? 38 : 45; // it stretches with a smile
    c.fillStyle = 'rgb(38 27 25 / 0.1)';
    for (const grow of [4, 2.5, 1, -0.5, -2]) {
      const end = wide + 5 + grow;
      c.beginPath(); c.moveTo(mid, 165 - grow); c.bezierCurveTo(mid + 16, 160 - grow, mid + 38, 163 - grow, mid + end, 182 + grow);
      c.bezierCurveTo(mid + 36, 178 + grow, mid + 18, 175 + grow, mid, 177 + grow); c.bezierCurveTo(mid - 18, 175 + grow, mid - 36, 178 + grow, mid - end, 182 + grow);
      c.bezierCurveTo(mid - 38, 163 - grow, mid - 16, 160 - grow, mid, 165 - grow); c.fill();
    }
    c.fillStyle = 'rgb(38 27 25 / 0.07)'; // the patch under the lip
    for (const size of [14, 10, 6]) { c.beginPath(); c.ellipse(mid, 211, size, size * 0.5, 0, 0, 7); c.fill(); }

    c.strokeStyle = c.fillStyle = '#5a2822'; c.lineWidth = 5;
    c.beginPath();
    if (mood === 'happy') { // an easy smile: teeth fill the mouth, between a thin upper lip and a fuller lower one
      const mouth = () => { c.beginPath(); c.moveTo(mid - 33, 181); c.quadraticCurveTo(mid, 187, mid + 33, 181); c.quadraticCurveTo(mid + 19, 197, mid, 197); c.quadraticCurveTo(mid - 19, 197, mid - 33, 181); };
      c.strokeStyle = '#b06a58'; c.lineWidth = 6; c.moveTo(mid - 22, 195); c.quadraticCurveTo(mid, 205, mid + 22, 195); c.stroke();
      mouth(); c.fillStyle = '#f3e9de'; c.fill();
      c.strokeStyle = '#6b352c'; c.lineWidth = 2.5; c.stroke();
      c.lineWidth = 4; c.beginPath(); c.moveTo(mid - 40, 178); c.quadraticCurveTo(mid - 34, 182, mid - 30, 182); c.quadraticCurveTo(mid, 187, mid + 30, 182); c.quadraticCurveTo(mid + 34, 182, mid + 40, 178); c.stroke();
    } else if (mood === 'surprise') { c.ellipse(mid, 194, 11, 12, 0, 0, 7); c.fill(); }
    else if (mood === 'strain') { c.fillStyle = '#fbf6ee'; c.roundRect(mid - 27, 181, 54, 16, 6); c.fill(); c.stroke(); c.lineWidth = 3; for (const x of [-13, 0, 13]) { c.beginPath(); c.moveTo(mid + x, 181); c.lineTo(mid + x, 197); c.stroke(); } }
    else if (mood === 'focus') { c.moveTo(mid - 22, 188); c.quadraticCurveTo(mid + 4, 192, mid + 24, 185); c.stroke(); }
    else { c.moveTo(mid - 37, 181); c.quadraticCurveTo(mid, 203, mid + 37, 181); c.stroke(); }
  });
  for (const mood of ['happy', 'calm', 'focus', 'surprise'] as const) { face(mood, mood); face(`${mood}-blink`, mood, true); }
  face('strain', 'strain');
  cell('hair', 3.3, (w, h) => { // strands, swept up and across
    c.lineWidth = 5;
    for (let i = 0; i < 19; i++) {
      const x = (i / 18) * w;
      c.strokeStyle = i % 3 ? 'rgb(12 9 11 / 0.5)' : 'rgb(92 78 80 / 0.22)';
      c.beginPath(); c.moveTo(x - 30, h); c.bezierCurveTo(x - 34, h * 0.6, x + 34, h * 0.5, x + 46, 0); c.stroke();
    }
  });

  // Shirt: thin paired stripes. The torso also has a button line.
  const stripes = (w: number, h: number, gap: number) => {
    c.fillStyle = 'rgb(92 96 110 / 0.62)';
    for (let x = gap / 2; x < w; x += gap) { c.fillRect(x - 4, 0, 2.6, h); c.fillRect(x + 2, 0, 2.6, h); }
  };
  cell('shirt', 0.85, (w, h) => {
    stripes(w, h, w / 8);
    c.fillStyle = 'rgb(92 96 110 / 0.35)'; c.fillRect(w / 2 - 9, 0, 2, h); c.fillRect(w / 2 + 9, 0, 2, h);
    c.fillStyle = '#8b8f9c'; for (const y of [70, 118, 166, 214]) { c.beginPath(); c.arc(w / 2, y, 4.5, 0, 7); c.fill(); }
  });
  cell('sleeve', 0.55, (w, h) => stripes(w, h, w / 3));

  // A generic table: a header and rows. Not a drawing of any real screen.
  cell('table', 1, (w) => {
    c.fillStyle = '#fff';
    c.fillRect(40, 46, w - 80, 34);
    c.globalAlpha = 0.6;
    for (const y of [104, 144, 184]) { c.fillRect(40, y, 44, 18); c.fillRect(104, y, w - 144, 18); }
  });
  cell('rows', 0.87, (w) => { c.fillStyle = '#2f5bea'; c.fillRect(20, 20, w - 40, 30); }); // only the header: the rows arrive as blocks
  text('store', 4, ['IndexedDB'], 150, '#fff');
  text('stream', 5, ['Server-Sent Events'], 120, '#fff');
  text('before', 2.6, ['39.4 MB'], 140, INK);
  text('after', 2.6, ['17.6 MB'], 140, INK);
  [['Pull', 'requests'], ['Trans-', 'lations'], ['API', 'mocks'], ['Table', 'skill'], ['SVG to', 'React']]
    .forEach((lines, i) => text(`flow${i}` as Label, 1.1, lines, 56, '#fff'));
  [...'482916'].forEach((digit, i) => text(`code${i}` as Label, 1, [digit], 190, INK));
  ['2022', '2023', '2026'].forEach((year, i) => text(`year${i}` as Label, 2.4 / [0.7, 1.4, 2.1][i], [year], [170, 100, 72][i], INK));

  ['Languages', 'Frontend', 'Build and performance', 'Browser and APIs', 'Tools'].forEach((name, i) => text(`stack${i}` as Label, 9.5, [name], 170, INK));
  text('riyadh', 1.6, ['Riyadh'], 96, '#fff');

  posts.slice(0, 4).forEach((title, i) => cell(`post${i}` as Label, 1.7, (w) => {
    c.fillStyle = '#fff'; c.textBaseline = 'top';
    let size = 38;
    let lines: string[];
    do { // the largest size at which the whole title fits
      font(--size, 700);
      lines = [''];
      for (const word of title.split(/\s+/)) {
        const next = `${lines[lines.length - 1]} ${word}`.trim();
        if (c.measureText(next).width > w - 64) lines.push(word); else lines[lines.length - 1] = next;
      }
    } while (lines.length * size * 1.18 > 172 && size > 16);
    lines.forEach((line, n) => c.fillText(line, 32, 30 + n * size * 1.18));
    c.fillStyle = '#ffd84d'; c.fillRect(32, 218, ((w - 64) * (i + 1)) / Math.min(posts.length, 4), 7);
  }));
  cell('mail', 1.5, (w, h) => {
    c.strokeStyle = INK; c.lineWidth = 10;
    c.beginPath(); c.moveTo(16, 18); c.lineTo(w / 2, h * 0.58); c.lineTo(w - 16, 18); c.stroke();
  });
  cell('crate', 1, (w, h) => {
    c.strokeStyle = 'rgb(255 255 255 / 0.55)'; c.lineWidth = 12; c.strokeRect(30, 30, w - 60, h - 60);
    font(110); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('JS', w / 2, h / 2 + 8);
  });
}
