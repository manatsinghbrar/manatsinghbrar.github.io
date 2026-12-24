// What the stage shows. Every scene is a function of `p`, how far the reader has scrolled through
// that story (0 to 1), so it plays forwards and backwards under their finger. Counts and sizes are
// real numbers from src/data/site.ts. The stage is a disc of radius 4.6 whose top is y = 0.
import type { Label, Mood } from './labels';

export type Ink = 'ink' | 'paper' | 'yellow' | 'blue' | 'dim';
export type Block = {
  x: number; y: number; z: number; w: number; h: number; d: number; ry: number; ink: Ink;
  round?: boolean; glow?: number; label?: Label; radius?: number;
};
/** Block `i` at time `t` and progress `p`; null = not used. `n` = article count. */
export type Scene = (i: number, t: number, p: number, n: number) => Block | null;
export type Stop =
  | 'hero' | 'bundle' | 'streaming' | 'data-table' | 'build' | 'threat-investigation' | 'access'
  | 'claude-code-workflows' | 'career-0' | 'career-1' | 'career-2'
  | 'record' | 'education' | 'awards' | 'clients' | 'stack' | 'writing' | 'contact' | 'lost';

export const COUNT = 120;

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Progress through one part of a scene, eased at both ends. */
export const part = (p: number, from: number, to: number) => { const v = clamp((p - from) / (to - from)); return v * v * (3 - 2 * v); };
export const mix = (a: number, b: number, v: number) => a + (b - a) * v;

const block = (x: number, y: number, z: number, w: number, h: number, d: number, ink: Ink, more: Partial<Block> = {}): Block => ({ x, y, z, w, h, d, ry: 0, ink, ...more });
const cubeAt = (x: number, y: number, z: number, s: number, ink: Ink, more: Partial<Block> = {}) => block(x, y, z, s, s, s, ink, more);
/** Block `i` of a solid stack, filled layer by layer, standing on the stage around (cx, cz). */
const stack = (i: number, cols: number, rows: number, step: number, cx: number, cz: number, ink: Ink) => cubeAt(
  cx + ((i % cols) - (cols - 1) / 2) * step,
  (Math.floor(i / (cols * rows)) + 0.5) * step,
  cz + ((Math.floor(i / cols) % rows) - (rows - 1) / 2) * step,
  step * 0.94, ink,
);
const trip = (i: number, total: number, t: number, speed: number) => (i / total + t * speed) % 1;

/** 10.37 MB is 24 blocks of 432 KB, and 2.16 MB is five of them. How many are left at `p`. */
const [BLOCKS, KEPT] = [24, 5];
export const blocksLeft = (p: number) => BLOCKS - Math.round((BLOCKS - KEPT) * clamp((p - 0.2) / 0.62));
const KEPT_SLOTS = [1, 3, 4, 5, 7]; // a plus in the bottom layer
const GONE_SLOTS = Array.from({ length: BLOCKS }, (_, i) => i).filter((i) => !KEPT_SLOTS.includes(i));
export const screensLit = (p: number) => Math.round(66 * clamp((p - 0.04) / 0.8));

/** 66 screens, 11 x 6, lit column by column. */
const wall = (i: number, t: number, p: number, y: number, z: number, step: number): Block | null => {
  if (i >= 66) return null;
  const [col, row] = [Math.floor(i / 6), i % 6];
  const lit = i < screensLit(p);
  const lift = lit ? Math.max(0, Math.sin(t * 1.2 - col * 0.45 - row * 0.3)) * 0.12 : 0;
  return block((col - 5) * step, y + (5.5 - row) * step, z + lift, step * 0.9, step * 0.9, 0.2, lit ? 'blue' : 'paper', { label: lit ? 'table' : undefined });
};
/** 64 thousand lines; the 24 that rise are mine. */
const share = (i: number, p: number, step: number, low: number, high: number): Block | null => {
  if (i >= 64) return null;
  const up = i < 24 ? part(p, i / 40, i / 40 + 0.2) : 0;
  const h = mix(low, high, up);
  return block((Math.floor(i / 8) - 3.5) * step, h / 2, ((i % 8) - 3.5) * step, step * 0.92, h, step * 0.92, up > 0.1 ? 'blue' : 'paper');
};

// Props for the character, who is 4.3 tall.
const STAIR = [0.7, 1.4, 2.1];
const RINGS = [[13, 2.7], [16, 3.3], [19, 3.9]]; // blocks and radius of each arc behind the figure
const figureCareer = (active: number): Scene => (i) =>
  i < 3 ? block((i - 1) * 2.5, STAIR[i] / 2, 0, 2.4, STAIR[i], 2.4, i === active ? 'yellow' : 'paper', { label: `year${i}` as Label }) : null;
const SLAB = 0.44; // height of one layer of the stack scene
/** Layer `i` of five slides in just as its step opens. */
const slabIn = (i: number, p: number) => part(p, i / 5 - 0.05, i / 5 + 0.05);
const [ROW, STEP] = [0.13, 0.17]; // one record in the streaming scene: its thickness, and the space it takes in the pile
const MB = 0.062; // height of one megabyte in the build scene

export const props: Record<Stop, Scene> = {
  hero: (i, t) => {
    let at = i;
    for (const [ring, [count, r]] of RINGS.entries()) {
      if (at >= count) { at -= count; continue; }
      const a = Math.PI * (-0.04 + (1.08 * at) / (count - 1));
      const wave = 0.5 + 0.5 * Math.sin(t * 1.1 + a * 4 + ring * 0.9);
      const h = 0.35 + wave * wave * (0.7 + ring * 0.55);
      return block(Math.cos(a) * r, h / 2, -Math.sin(a) * r, 0.52, h, 0.5, wave > 0.93 ? 'yellow' : (at + ring) % 5 === 2 ? 'blue' : 'paper', { ry: a - Math.PI / 2 });
    }
    return null;
  },
  bundle: (i, t, p) => {
    if (i >= BLOCKS) return null;
    // The first five stay. The rest leave from the top down.
    const slot = i < KEPT ? KEPT_SLOTS[i] : GONE_SLOTS[i - KEPT];
    const [col, row, layer] = [slot % 3, Math.floor(slot / 3) % 3, Math.floor(slot / 9)];
    const load = blocksLeft(p) / BLOCKS;
    const down = part(p, 0.84, 0.97); // then they come down in front: three, and two on top
    const [x, z] = [(col - 1) * 0.92, (row - 1) * 0.92];
    const shake = Math.sin(t * 17) * 0.025 * load;
    if (i < KEPT) {
      const [hx, hy] = i < 3 ? [(i - 1) * 0.92, 1.55] : [(i - 3.5) * 0.92, 2.47];
      return cubeAt(mix(x, hx, down) + shake, mix(4.86, hy, down), mix(z, 1.8, down), 0.9, 'blue', { label: 'crate' });
    }
    const start = 0.2 + (0.62 * (BLOCKS - 1 - i)) / (BLOCKS - KEPT);
    const gone = part(p, start, start + 0.09);
    const away = i % 2 ? 1 : -1;
    return cubeAt(x + shake + away * gone * 2.6, 4.86 + layer * 0.92 + Math.sin(gone * Math.PI) * 0.9 - gone * 1.2, z, 0.9 * (1 - gone), 'blue', { label: 'crate', ry: gone * away * 2 });
  },
  streaming: (i, t, p) => { // rows drop out of the stream onto a pile that only grows; five at a time go to the screen
    const [cx, cz] = [-0.1, -1];
    const side = (n: number) => cx + (n % 2 ? 0.64 : -0.64);
    if (i === 0) return block(cx, 6, cz, 3.3, 0.66, 0.8, 'ink', { label: 'stream' });
    if (i < 3) return block(cx + (i === 1 ? -1.53 : 1.53), 2.85, cz - 0.2, 0.16, 5.7, 0.16, 'ink');
    if (i === 3) return block(cx, 0.36, cz + 0.05, 2.9, 0.72, 1.9, 'blue', { label: 'store' });
    if (i === 4) return block(3.05, 2.5, 0.6, 2, 2.3, 0.14, 'ink', { label: 'rows' }); // the screen
    if (i === 5) return block(3.05, 0.7, 0.55, 0.14, 1.4, 0.14, 'ink');
    if (i === 6) return block(3.05, 0.06, 0.55, 1, 0.12, 1, 'ink', { round: true });
    const height = 3 + 17 * clamp(p / 0.9); // rows in each half of the pile
    if (i < 12) { // five at a time go to the screen, on their own clock like the stream, then make way for the next five
      const row = i - 7;
      const v = (t * 0.2 + 0.5 - row * 0.07) % 1; // the half turn: with reduced motion, all five are on the screen
      const s = part(v, 0, 0.06) * (v < 0.88 ? 1 : 0);
      const out = part(v, 0.06, 0.28);
      return block(
        mix(side(row), 3.05, out), mix(0.72 + (height - 1.5) * STEP, 2.88 - row * 0.32, out), mix(cz + 0.1, 0.72, out) + Math.sin(out * Math.PI) * 0.9,
        mix(1.2, 1.64, out) * s, mix(ROW, 0.2, out) * s, mix(1.5, 0.08, out) * s, 'yellow',
      );
    }
    if (i < 52) {
      const at = i - 12;
      const s = clamp(height - Math.floor(at / 2));
      return block(side(at), 0.72 + (Math.floor(at / 2) + 0.5) * STEP, cz, 1.2 * s, ROW * s, 1.5 * s, 'paper');
    }
    if (i >= 62) return null;
    const v = trip(i - 52, 10, t, 0.3);
    const fall = Math.min(1, v / 0.7);
    const s = v < 0.7 ? Math.min(1, v * 8) : 0; // landed: gone well before it loops, or it shows on its way back up
    return block(side(i), mix(5.6, 0.72 + height * STEP, fall * fall), cz, 1.2 * s, ROW * s, 1.5 * s, i % 5 ? 'paper' : 'yellow');
  },
  'data-table': (i, t, p) => wall(i, t, p, 1.1, -1.9, 0.7),
  build: (i, _t, p) => {
    const after = mix(39.4, 17.6, part(p, 0.12, 0.8)) * MB;
    return [
      block(-1.75, (39.4 * MB) / 2, -0.4, 2.3, 39.4 * MB, 2.3, 'paper'),
      block(1.75, after / 2, -0.4, 2.3, after, 2.3, 'blue'),
      block(-1.75, 0.34, 1.5, 1.8, 0.68, 0.12, 'paper', { label: 'before' }),
      block(1.75, 0.34, 1.5, 1.8, 0.68, 0.12, 'yellow', { label: 'after' }),
    ][i] ?? null;
  },
  'threat-investigation': (i, _t, p) => share(i, p, 0.74, 0.16, 0.62),
  access: (i, t, p) => {
    if (i < 2) return block(i ? 1.6 : -1.6, 2.4, -0.6, 0.42, 4.8, 0.55, 'paper');
    if (i === 2) return block(0, 5, -0.6, 3.62, 0.42, 0.55, 'paper');
    if (i === 3) { // the door, on its left hinge
      const a = part(p, 0.58, 0.8) * 1.75;
      return block(-1.36 + Math.cos(a) * 1.36, 2.35, -0.6 + Math.sin(a) * 1.36, 2.7, 4.68, 0.14, 'blue', { ry: -a });
    }
    if (i === 4) { const a = part(p, 0.58, 0.8) * 1.75; return block(-1.36 + Math.cos(a) * 2.4, 2.2, -0.6 + Math.sin(a) * 2.4 + 0.16, 0.16, 0.5, 0.16, 'yellow', { ry: -a }); }
    if (i < 11) { // six digits, typed as you scroll
      const digit = i - 5;
      const on = p > 0.06 + digit * 0.08;
      return cubeAt((digit - 2.5) * 0.64, 5.58 + (on ? Math.sin(t * 2 - digit * 0.6) * 0.03 : 0), -0.6, 0.56, on ? 'yellow' : 'dim', { label: on ? (`code${digit}` as Label) : undefined });
    }
    return null;
  },
  'claude-code-workflows': (i, t, p) => { // five helpers on labelled stands, five pieces each
    if (i >= 25) return null;
    const [who, piece] = [Math.floor(i / 5), i % 5];
    const x = -1.55 + who * 1.24;
    const z = 1.55 - Math.abs(who - 1.6) * 0.32;
    const on = part(p, who * 0.17, who * 0.17 + 0.14);
    if (piece === 0) return block(x, 0.55, z, 1.1, 1.1, 1.1, 'blue', { round: true, label: `flow${who}` as Label });
    const y = 1.1 + Math.abs(Math.sin(t * 3 - who * 0.7)) * 0.2 * on;
    const s = Math.max(on, 0.001);
    if (piece === 1) return block(x, y + 0.24 * s, z, 0.5 * s, 0.48 * s, 0.42 * s, 'yellow');
    if (piece === 2) return block(x, y + 0.76 * s, z, 0.76 * s, 0.58 * s, 0.62 * s, 'paper', { radius: 0.14 });
    return block(x + (piece === 3 ? -0.16 : 0.16) * s, y + 0.78 * s, z + 0.32 * s, 0.1 * s, 0.17 * s, 0.05 * s, 'ink', { radius: 0.04 });
  },
  'career-0': figureCareer(0),
  'career-1': figureCareer(1),
  'career-2': figureCareer(2),
  record: (i, _t, p) => { // 2,300 commits, a hundred to a block
    if (i >= 23) return null;
    const s = part(p, i / 30, i / 30 + 0.1);
    const b = stack(i, 3, 2, 0.88, 1.35, -0.5, (i * 7) % 5 === 3 ? 'yellow' : 'blue');
    return { ...b, y: b.y + (1 - s) * 1.6, w: b.w * s, h: b.h * s, d: b.d * s };
  },
  education: (i, _t, p) => { // a book a year, then the cap
    if (i < 4) {
      const s = part(p, i * 0.14 - 0.1, i * 0.14 + 0.06);
      return block(1.4, 0.3 + i * 0.6 + (1 - s) * 1.5, 0, 2.8 * s, 0.54 * s, 2 * s, (['blue', 'paper', 'yellow', 'blue'] as const)[i], { ry: [0.1, -0.14, 0.06, -0.08][i] });
    }
    const y = 2.4 + (1 - part(p, 0.56, 0.76)) * 2.6;
    return [
      block(1.4, y + 0.22, 0, 1.2, 0.44, 1.2, 'ink', { round: true }),
      block(1.4, y + 0.5, 0, 2, 0.12, 2, 'ink', { ry: 0.6 }),
      block(1.4, y + 0.6, 0, 0.2, 0.1, 0.2, 'yellow', { round: true }),
      block(2.3, y + 0.2, 0.95, 0.12, 0.7, 0.12, 'yellow'), // tassel
    ][i - 4] ?? null;
  },
  awards: (i, _t, p) => { // two of them, one each side
    if (i >= 10) return null;
    const [who, piece] = [Math.floor(i / 5), i % 5];
    const x = who ? 2.7 : -2.7;
    const s = Math.max(0.001, who ? part(p, 0.35, 0.6) : part(p, -0.1, 0.15));
    return [
      block(x, 0.6, 0.2, 1.6, 1.2, 1.6, 'paper'),
      block(x, 1.2 + 0.12 * s, 0.2, 0.95 * s, 0.24 * s, 0.95 * s, 'ink', { round: true }),
      block(x, 1.2 + 0.5 * s, 0.2, 0.22 * s, 0.6 * s, 0.22 * s, 'yellow', { round: true }),
      block(x, 1.2 + 1.3 * s, 0.2, 1.05 * s, 1.1 * s, 1.05 * s, 'yellow', { round: true, radius: 0.3 }),
      block(x, 1.2 + 1.4 * s, 0.2, 1.6 * s, 0.5 * s, 0.16 * s, 'yellow'), // handles
    ][piece];
  },
  clients: (i, t) => { // a talk: the board, the lectern, and the backs of the audience
    if (i === 0) return block(1.5, 3.1, -1.6, 3.8, 2.4, 0.16, 'ink', { label: 'riyadh', ry: -0.12 });
    if (i < 3) return block(i === 1 ? 0.3 : 2.7, 0.95, i === 1 ? -1.8 : -1.5, 0.14, 1.9, 0.14, 'ink');
    if (i === 3) return block(-1.7, 0.85, 0.7, 1.3, 1.7, 0.6, 'blue');
    if (i >= 14) return null;
    const who = Math.floor((i - 4) / 2);
    const x = (who - 2) * 1.35;
    const z = 3.2 - Math.abs(who - 2) * 0.35;
    const y = Math.sin(t * 1.5 + who * 1.7) * 0.02;
    return i % 2 ? block(x, 1.05 + y, z, 0.46, 0.5, 0.46, 'dim', { radius: 0.2 }) : block(x, 0.4, z, 0.78, 0.8, 0.5, who % 2 ? 'yellow' : 'paper', { radius: 0.2 });
  },
  stack: (i, _t, p) => {
    if (i >= 5) return null;
    const s = slabIn(i, p);
    const open = i === Math.min(4, Math.floor(p * 5));
    return block((i % 2 ? 1 : -1) * (1 - s) * 3, (i + 0.5) * SLAB, 0.2, 4 * s, SLAB * 0.94 * s, 2.4 * s, open ? 'yellow' : 'paper', { label: `stack${i}` as Label });
  },
  writing: (i, _t, p, n) => {
    const count = Math.min(n, 4);
    const showing = Math.min(count - 1, Math.floor(p * count));
    return [
      block(1.55, 3.15, -1.3, 4.6, 2.75, 0.16, 'ink', { label: `post${showing}` as Label, ry: -0.14 }), // the board shows one article at a time
      block(0, 0.95, -1.35, 0.14, 1.9, 0.14, 'ink'),
      block(3.05, 0.95, -0.95, 0.14, 1.9, 0.14, 'ink'),
      block(-2.1, 1.95, 1.3, 3, 0.16, 1.4, 'paper'),
      block(-3.4, 0.94, 1.3, 0.16, 1.88, 1.2, 'paper'),
      block(-0.8, 0.94, 1.3, 0.16, 1.88, 1.2, 'paper'),
      block(-2.2, 2.07, 1.25, 1.3, 0.08, 0.85, 'dim'),
      block(-2.2, 2.45, 1.68, 1.3, 0.8, 0.07, 'dim'),
      block(-1.05, 2.2, 1.4, 0.32, 0.36, 0.32, 'yellow', { round: true }), // mug
    ][i] ?? null;
  },
  lost: (i) => share(i, 0, 0.74, 0.16, 0.62), // the 404 page: a floor of blank tiles
  contact: (i, _t, p) => {
    const sent = part(p, 0.12, 0.72);
    const fit = 1 - part(p, 0.62, 0.74);
    return [
      block(2.5, 1.1, 0.2, 0.26, 2.2, 0.26, 'ink'),
      block(2.5, 2.7, 0.2, 1.2, 1.1, 1.8, 'blue', { radius: 0.3 }),
      block(2.5, 2.75, 1.11, 0.8, 0.1, 0.04, 'ink'), // the slot
      block(3.2, mix(2.5, 3.2, part(p, 0.7, 0.9)), 0, 0.12, 0.9, 0.14, 'yellow'), // flag goes up when it lands
      block(3.2, mix(2.75, 3.5, part(p, 0.7, 0.9)), 0.3, 0.12, 0.36, 0.55, 'yellow'),
      block(mix(0.5, 2.5, sent), mix(2.1, 2.8, sent) + Math.sin(sent * Math.PI) * 1.5, mix(1.5, 1.2, sent), 0.96 * fit, 0.64 * fit, 0.06, 'paper', { label: 'mail', ry: (1 - sent) * 0.4 }),
    ][i] ?? null;
  },
};

/** The highest point each scene reaches. Phones frame the shot to it; wider screens use one shot for all. */
export const tops: Record<Stop, number> = {
  hero: 5, bundle: 7.3, streaming: 6.8, 'data-table': 5.8, build: 7.1, 'threat-investigation': 5.4, access: 6.4,
  'claude-code-workflows': 5, 'career-0': 5.6, 'career-1': 6.3, 'career-2': 7.3,
  record: 5, education: 5.3, awards: 5.2, clients: 5, stack: 7.2, writing: 5, contact: 5.2, lost: 4.8,
};

/** Arms: [forward, outward] in radians. 0 hangs down, forward 1.5 points ahead, 3.1 is overhead. */
export type Pose = {
  x: number; y: number; z: number; ry: number; left: [number, number]; right: [number, number];
  mood?: Mood; // left out: worked out from what they are doing
  wave?: boolean; type?: boolean; strain?: boolean; lens?: boolean;
};
export const pose = (x: number, y: number, z: number, ry: number, left: [number, number], right: [number, number], more: Partial<Pose> = {}): Pose => ({ x, y, z, ry, left, right, ...more });
export const poses: Record<Stop, (p: number) => Pose> = {
  hero: () => pose(0, 0, 0.6, 0.05, [0, 0.12], [0, 2.55], { wave: true }),
  bundle: (p) => {
    const down = part(p, 0.84, 0.97);
    const arm = mix(3.02, 1.3, down);
    return pose(0, 0, 0, 0, [arm, mix(0.1, -0.12, down)], [arm, mix(0.1, -0.12, down)], { strain: p < 0.55, mood: p >= 0.84 ? 'happy' : undefined });
  },
  streaming: (p) => pose(-3.1, 0, 0.6, 0.35, [0, 0.12], [0.2, mix(0.12, 2.5, part(p, 0.8, 0.95))], { mood: p > 0.8 ? 'happy' : 'calm' }),
  'data-table': (p) => pose(mix(-3.1, 2.7, part(p, 0.02, 0.86)), 0, 0.7, mix(0.45, -0.25, p), [0, 0.12], [0.2, mix(2.2, 0.25, part(p, 0.86, 1))], { mood: p > 0.86 ? 'happy' : 'calm' }),
  build: (p) => pose(1.75, mix(39.4, 17.6, part(p, 0.12, 0.8)) * MB, -0.3, -0.15, [0, mix(0.5, 1.5, Math.sin(Math.PI * p))], [0, mix(0.5, 1.5, Math.sin(Math.PI * p))], { mood: p > 0.12 && p < 0.8 ? 'surprise' : 'happy' }),
  'threat-investigation': (p) => pose(1.5, 0.16, mix(-1.6, 1.4, p), -0.6, [0, 0.12], [0.95, 0.1], { lens: true }),
  access: (p) => pose(mix(0.9, 0.1, part(p, 0.6, 0.75)), 0, mix(1.9, -0.7, part(p, 0.74, 0.98)), p < 0.6 ? 2.9 : p < 0.9 ? 3.14 : 0, [0, 0.12], [p < 0.55 ? 2.5 : 0, p < 0.9 ? 0.12 : 0.3], { mood: 'happy' }),
  'claude-code-workflows': () => pose(-3, 0, -0.1, 0.45, [0, 0.12], [1.2, 0.55]),
  'career-0': () => pose(-2.5, STAIR[0], 0, 0.25, [0, 0.15], [0, 0.15]),
  'career-1': () => pose(0, STAIR[1], 0, 0.05, [0, 0.45], [0, 0.45]),
  'career-2': () => pose(2.5, STAIR[2], 0, -0.15, [0, 2.6], [0, 2.6], { mood: 'happy' }),
  record: () => pose(-2.1, 0, 0.5, 0.3, [0, 0.12], [1.3, 0.5]),
  education: (p) => pose(-2, 0, 0.5, 0.3, [0, 0.12], p > 0.7 ? [0, 2.6] : [0.3, 0.3], { mood: p > 0.7 ? 'happy' : 'calm' }),
  awards: (p) => pose(0, 0, 0.4, 0, [0, 2.5], [0, p > 0.45 ? 2.5 : 0.15], { mood: 'happy' }),
  clients: () => pose(-1.7, 0, -0.5, 0.15, [0.7, 0.1], [0.4, 1.4], { mood: 'happy' }),
  stack: (p) => pose(0, [0, 1, 2, 3, 4].reduce((y, i) => y + slabIn(i, p) * SLAB, 0), 0.1, 0.05, [0, 0.4], [0, 0.4], { mood: 'happy' }),
  writing: () => pose(-2.2, 0, 0, 0.12, [1.1, -0.1], [1.1, -0.1], { type: true }),
  lost: () => pose(0, 0.16, 0.6, 0.35, [0, 0.12], [0.95, 0.1], { lens: true }),
  contact: (p) => pose(-0.9, 0, 0.4, 0.2, [0, 0.12], p < 0.45 ? [1.5, 0.25] : [0, 2.55], { wave: p >= 0.45 }),
};
