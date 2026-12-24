// The character: a figure of soft rounded shapes, drawn after the site's author, that eases from pose
// to pose, and swings its legs when it moves.
import { mul, place, type Mat, type Renderer, type Rgb } from './gl';
import { labelIndex, type Label, type Mood } from './labels';
import type { Pose } from './scenes';

const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
const [SKIN, HAIR, SHIRT, CUFF, JEANS, SHOE, SOLE, BLACK, BAND, GLASS] =
  ['#d29b72', '#231d1f', '#f4f2ec', '#dfddd6', '#2f4673', '#eceae4', '#c9c5bb', '#23262e', '#ffcf33', '#a9c4ff'].map(rgb);

const moodOf = (now: Pose): Mood =>
  now.mood ?? (now.strain ? 'strain' : now.type || now.lens ? 'focus' : now.wave ? 'happy' : 'calm');

export function createFigure(scale: number) {
  const SCALE: Mat = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1];
  const body = { x: 0, y: 0, z: 0.6, ry: 0, lf: 0, lo: 0, rf: 0, ro: 0, head: 0, nod: 0 };

  function draw(r: Renderer, now: Pose, t: number, dt: number, ease: (rate: number) => number, pointer = { x: 0, y: 0 }) {
    const wave = now.wave ? Math.sin(t * 6) * 0.28 : 0;
    const tap = (side: number) => (now.type ? Math.sin(t * 14 + side * 2) * 0.07 : 0);
    const shake = now.strain ? Math.sin(t * 17) * 0.02 : 0;
    const goal = {
      x: now.x + shake, y: now.y, z: now.z, ry: now.ry, lf: now.left[0] + tap(0), lo: now.left[1], rf: now.right[0] + tap(1), ro: now.right[1] + wave,
      head: Math.abs(now.ry) > 1.5 ? 0 : pointer.x * 0.5 - now.ry * 0.5, nod: pointer.y * 0.22 + (now.type ? 0.2 : 0),
    };
    const from = { x: body.x, z: body.z };
    for (const k of Object.keys(goal) as (keyof typeof goal)[]) body[k] += (goal[k] - body[k]) * ease(k === 'x' || k === 'z' ? 5 : 9);
    const speed = dt > 0 ? Math.hypot(body.x - from.x, body.z - from.z) / dt : 0;
    const stride = Math.sin(t * 13) * Math.min(0.7, speed * 0.25);
    const breath = Math.sin(t * 2) * 0.02;

    const at: Mat = mul(place(body.x, body.y, body.z, body.ry), SCALE);
    const piece = (m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, tint: Rgb, radius = 1, label?: Label, rz = 0, rx = 0, taper = 0) => // radius 1: as round as it gets
      r.box(mul(m, place(x, y, z, 0, rx, rz)), w, h, d, tint, radius, { soft: true, label: labelIndex(label), taper, glow: tint === HAIR ? 0.68 : 0 });
    /** Labels print on the front only, so cloth is drawn twice, once turned round (and set back a hair, or the two flicker). */
    const cloth = (m: Mat, y: number, w: number, h: number, d: number, radius: number, label: Label, back = label) => {
      piece(m, 0, y, 0, w, h, d, SHIRT, radius, label);
      piece(mul(m, place(0, 0, -0.012, Math.PI)), 0, y, 0, w, h, d, SHIRT, radius, back);
    };
    for (const side of [-1, 1]) {
      const leg = mul(at, place(side * 0.24, 1.05, 0, 0, stride * side));
      piece(leg, 0, -0.38, 0, 0.47, 1.06, 0.54, JEANS, 0.2);
      piece(leg, 0, -0.93, 0.1, 0.4, 0.24, 0.72, SHOE, 0.12);
      piece(leg, 0, -1.01, 0.1, 0.42, 0.09, 0.75, SOLE, 0.045);
      const [forward, out] = side < 0 ? [body.lf, body.lo] : [body.rf, body.ro];
      const arm = mul(at, place(side * 0.56, 1.98 + breath, 0, 0, -forward - stride * side, side * out));
      cloth(arm, -0.24, 0.35, 0.74, 0.39, 0.17, 'sleeve');
      piece(arm, 0, -0.58, 0, 0.38, 0.17, 0.42, CUFF, 0.08); // rolled up
      piece(arm, 0, -0.78, 0, 0.23, 0.56, 0.25, SKIN);
      piece(arm, 0, -0.93, 0, 0.27, 0.09, 0.29, side > 0 ? BLACK : BAND, 0.04); // watch strap, wristband
      if (side > 0) piece(arm, 0.13, -0.93, 0, 0.07, 0.17, 0.19, BLACK, 0.03);
      piece(arm, 0, -1.09, 0, 0.27, 0.3, 0.29, SKIN);
      piece(arm, -side * 0.12, -1.04, 0.07, 0.11, 0.19, 0.12, SKIN, 1, undefined, -side * 0.35); // thumb
      if (side > 0 && now.lens) { // a magnifying glass
        piece(arm, 0, -1.4, 0, 0.12, 0.6, 0.12, BLACK, 0.05);
        const glass = mul(arm, place(0, -2.05, 0, 0, Math.PI / 2));
        r.box(glass, 0.86, 0.12, 0.86, BLACK, 0.05, { round: true });
        r.box(glass, 0.68, 0.15, 0.68, GLASS, 0.02, { round: true, glow: 0.35 });
      }
    }
    piece(at, 0, 1.08, 0, 0.88, 0.3, 0.48, JEANS, 0.14); // hips
    cloth(at, 1.55 + breath, 0.98, 1.16, 0.64, 0.24, 'shirt', 'sleeve');
    piece(at, 0, 2.13 + breath, 0, 0.36, 0.34, 0.36, SKIN, 0.16); // neck
    for (const side of [-1, 1]) piece(at, side * 0.15, 2.1 + breath, 0.21, 0.28, 0.13, 0.1, SHIRT, 0.04, undefined, side * 0.55, -0.35); // collar

    const head = mul(at, place(0, 2.16 + breath, 0, body.head, body.nod));
    const mood = moodOf(now);
    piece(head, 0, 0.55, 0, 0.92, 1.1, 0.92, SKIN, 0.36, mood !== 'strain' && t % 4.2 < 0.12 ? `${mood}-blink` : mood, 0, 0, 0.12);
    piece(head, 0, 0.58, 0.415, 0.12, 0.28, 0.11, SKIN, 0.06, undefined, 0, -0.2, -0.35); // nose: a bridge that widens, then the tip
    piece(head, 0, 0.485, 0.45, 0.165, 0.11, 0.14, SKIN);
    for (const side of [-1, 1]) {
      piece(head, side * 0.475, 0.53, -0.03, 0.13, 0.3, 0.2, SKIN, 1, undefined, -side * 0.12); // ears
      piece(head, side * 0.425, 0.84, -0.02, 0.12, 0.44, 0.6, HAIR, 0.06); // sides, cut close
    }
    piece(head, 0, 0.7, -0.18, 0.95, 0.86, 0.66, HAIR, 0.32);
    // The top: one tall mass brushed up and back, fuller than the sides. A few broad waves break its outline.
    piece(head, 0, 1.03, -0.08, 1.0, 0.38, 0.8, HAIR, 0.18);
    piece(head, 0.02, 1.07, 0.24, 0.96, 0.26, 0.42, HAIR, 0.13, 'hair', 0, -0.16);
    for (const [x, y, z, w, h, tilt] of [
      [-0.34, 1.07, 0.2, 0.36, 0.34, 0.5], [-0.14, 1.15, 0.22, 0.46, 0.34, 0.3], [0.1, 1.18, 0.21, 0.48, 0.34, 0.08], [0.32, 1.12, 0.17, 0.38, 0.38, -0.3],
      [-0.2, 1.13, -0.12, 0.5, 0.34, 0.25], [0.16, 1.15, -0.14, 0.54, 0.34, -0.12],
    ]) piece(head, x, y, z, w, h, 0.46, HAIR, 0.17, 'hair', tilt, -0.2);
  }

  return { draw };
}
