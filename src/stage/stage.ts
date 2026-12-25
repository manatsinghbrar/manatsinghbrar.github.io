// Runs the page's two views. 3D: works out which story the reader is in and how far through it,
// and eases every prop and the figure there. Plain: the stage is off and nothing is drawn.
import { createFigure } from './figure';
import { createRenderer, place, type Renderer, type Rgb } from './gl';
import { drawLabels, labelIndex, type Label } from './labels';
import { blocksLeft, COUNT, poses, props, screensLit, tops, type Ink, type Stop } from './scenes';
import { mountView } from './view';

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
type Palette = Record<Ink | 'floor' | 'base', Rgb>;
const LIGHT: Palette = { ink: hex('#23262e'), paper: hex('#f6f7fb'), yellow: hex('#ffcf33'), blue: hex('#3a66f2'), dim: hex('#aeb7c9'), floor: hex('#eef1f8'), base: hex('#dbe3f3') };
const DARK: Palette = { ...LIGHT, ink: hex('#3b4152'), paper: hex('#c3cadb'), dim: hex('#596178'), floor: hex('#262b38'), base: hex('#1a1e29') };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function start(root: HTMLElement, canvas: HTMLCanvasElement) {
  const labels = document.createElement('canvas');
  const posts = [...root.querySelectorAll('[data-post]')].map((el) => el.textContent?.trim() ?? '');
  drawLabels(labels, posts);
  const build = () => createRenderer(canvas, COUNT + 64, labels);
  const first = build();
  if (!first) return null;
  let gl: Renderer | null = first;
  // Labels are drawn in the page's font once it has loaded.
  document.fonts.load("750 40px 'Mona Sans'").then(() => { drawLabels(labels, posts); gl?.upload(); }, () => {});

  const caption = root.querySelector<HTMLElement>('[data-caption]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 900px)'); // the same width as in figure.css

  // A scene is a section taller than the screen whose text stays pinned while it scrolls past.
  // One marked data-flow is ordinary scrolling text instead (case pages): it runs from the top of the
  // page to its own end. Steps share the distance; steps with the same key are beats of one drawing.
  const sections = [...root.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => {
    const steps = [...el.querySelectorAll<HTMLElement>('[data-step]')];
    return { el, pin: el.firstElementChild as HTMLElement, steps, keys: steps.length ? steps.map((s) => s.dataset.step as Stop) : [el.dataset.scene as Stop] };
  });

  let running = false;
  let onScreen = true; // article pages scroll the stage away: stop drawing then
  let stop: Stop = sections[0].keys[0];
  let previous = stop;
  let target = 0; // where the scroll says the scene is
  let p = 0; // where it is drawn: follows with a little weight
  let note = '';
  let changed = -10; // seconds, on the same clock as `now`
  let last = 0;
  let queued = 0;
  const pointer = { x: 0, y: 0 };
  const eye = { x: 0, y: 0, turn: 0 };
  const WIDE = { fov: 0.57, look: 2.35 }; // the one shot that holds every scene
  let shot: typeof WIDE | undefined;
  /** Phones: zoom in until the scene's top, the front of the disc or its sides reach the edge. */
  const closeUp = (stop: Stop, aspect: number) => {
    const [up, down] = [Math.atan((tops[stop] - 4.9) / 17.6), -0.4]; // angles from a camera 4.9 high and 17.6 away
    return { fov: Math.max(up - down, 2 * Math.atan(0.29 / aspect)), look: 4.9 + Math.tan((up + down) / 2) * 17.6 };
  };
  // x y z w h d ry r g b glow
  const live = Array.from({ length: COUNT }, () => ({ v: new Array<number>(11).fill(0), round: false, label: undefined as Label | undefined, radius: 0.06 }));
  const figure = createFigure(1.3);

  function frame(ms: number) {
    queued = 0;
    if (!gl || !running || !onScreen) return;
    const now = ms / 1000;
    const dt = Math.min(0.05, Math.max(0, now - last));
    last = now;
    const snap = still.matches;
    const t = snap ? 1.2 : now; // reduced motion: one fixed moment, moved only by scrolling
    const ease = (rate: number) => (snap ? 1 : 1 - Math.exp(-dt * rate));
    const dark = document.documentElement.dataset.theme === 'dark';
    const colors = dark ? DARK : LIGHT;
    p += (target - p) * ease(9);

    live.forEach((b, i) => {
      const arrived = snap || now - changed > i * 0.004; // props leave one after another
      const goal = props[arrived ? stop : previous](i, t, arrived ? p : 1, posts.length);
      const v = b.v;
      const to = goal
        ? [goal.x, goal.y, goal.z, goal.w, goal.h, goal.d, goal.ry, ...colors[goal.ink], goal.glow ?? 0]
        : [v[0], Math.max(0, v[1] - 0.2), v[2], 0, 0, 0, v[6], v[7], v[8], v[9], 0];
      if (goal) {
        // A box cannot turn into a cylinder: start again from nothing.
        if (b.round !== !!goal.round) v[3] = v[4] = v[5] = 0;
        Object.assign(b, { round: !!goal.round, label: goal.label, radius: goal.radius ?? 0.06 });
        // Appearing, or looping back to the start of a trip: jump there instead of flying across.
        if (v[3] < 0.08) for (const k of [0, 1, 2, 6, 7, 8, 9]) v[k] = to[k];
      }
      const [move, tint] = [ease(9), ease(20)]; // colour changes fast: halfway from blue to yellow is grey
      for (let n = 0; n < 11; n++) v[n] += (to[n] - v[n]) * (n < 7 ? move : tint);
      gl?.box(place(v[0], v[1], v[2], v[6]), v[3], v[4], v[5], [v[7], v[8], v[9]], b.radius, { round: b.round, glow: v[10], label: labelIndex(b.label) });
    });
    gl.box(place(0, -0.17, 0), 9.5, 0.34, 9.5, colors.floor, 0.1, { round: true });
    gl.box(place(0, -0.24, 0), 9.64, 0.09, 9.64, colors.blue, 0.03, { round: true, glow: 1 }); // the lit rim
    gl.box(place(0, -1.5, 0), 9.1, 2.4, 9.1, colors.base, 0.05, { round: true });
    figure.draw(gl, poses[stop](p), t, dt, ease, pointer);

    eye.x += ((snap ? 0 : pointer.x) - eye.x) * ease(3);
    eye.y += ((snap ? 0 : pointer.y) - eye.y) * ease(3);
    eye.turn += (p - 0.5 - eye.turn) * ease(4); // the camera drifts round as a story plays
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const wanted = phone.matches ? closeUp(stop, aspect) : WIDE;
    shot ??= { ...wanted };
    shot.fov += (wanted.fov - shot.fov) * ease(4);
    shot.look += (wanted.look - shot.look) * ease(4);
    // Wide shot: pull back until the whole disc fits a narrow canvas.
    const far = phone.matches ? 1 : Math.max(1, 0.98 / aspect);
    const angle = 0.13 + eye.turn * 0.16 + eye.x * 0.1;
    gl.draw([Math.sin(angle) * 17.6 * far, (4.9 - eye.y * 0.8) * far, Math.cos(angle) * 17.6 * far], [0, shot.look, 0], shot.fov, dark ? [0.34, 0.86, 0.9] : [0.62, 0.52, 0.1]);
    if (!snap) request();
  }
  const request = () => { if (running && onScreen) queued ||= requestAnimationFrame(frame); };

  // Text taller than its space must scroll that much further before it pins. Measured with each step open,
  // so the text does not jump between steps.
  let measured = '';
  function measure() {
    if (!running) return;
    const size = `${innerWidth} ${getComputedStyle(sections[0].pin).minHeight}`;
    if (size === measured) return; // a phone's address bar sliding away also fires resize
    measured = size;
    for (const { el, pin, steps } of sections) {
      if (el.hasAttribute('data-flow')) continue;
      const on = steps.findIndex((s) => s.classList.contains('is-on'));
      const open = (i: number) => steps.forEach((s, n) => s.classList.toggle('is-on', n === i));
      const heights = (steps.length ? steps : [pin]).map((_, i) => { open(i); return pin.offsetHeight; });
      open(on);
      el.style.setProperty('--over', `${Math.max(0, Math.max(...heights) - parseFloat(getComputedStyle(pin).minHeight))}px`);
    }
  }

  function read() {
    if (!running) return;
    const line = innerHeight * 0.55;
    const here = sections.reduce((a, b) => (b.el.getBoundingClientRect().top <= line ? b : a));
    const pinned = parseFloat(getComputedStyle(here.pin).top) || 0;
    const box = here.el.getBoundingClientRect();
    const flow = here.el.hasAttribute('data-flow');
    const travel = flow ? box.bottom + scrollY - innerHeight : here.el.offsetHeight - here.pin.offsetHeight;
    const through = travel > 0 ? clamp((flow ? scrollY : pinned - box.top) / travel) : 0;
    const count = here.keys.length;
    const index = Math.min(count - 1, Math.floor(through * count));
    const next = here.keys[index];
    const beats = here.keys.filter((k) => k === next).length;
    target = clamp((through * count - here.keys.indexOf(next)) / beats);

    for (const s of sections) s.steps.forEach((el, i) => el.classList.toggle('is-on', s === here && i === index));
    if (next !== stop) {
      previous = stop; stop = next; changed = performance.now() / 1000;
      p = target;
    }
    const counted =
      next === 'data-table' ? `${screensLit(target)} of 66 screens`
      : next === 'bundle' && target > 0.2 && target < 0.84 ? `${blocksLeft(target)} blocks left`
      : next === 'bundle' && target >= 0.84 ? here.el.dataset.noteEnd
      : here.steps[index]?.dataset.note ?? here.el.dataset.note;
    if (caption && note !== (counted ?? '')) caption.textContent = note = counted ?? '';
    request();
  }

  new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; request(); }).observe(canvas);
  addEventListener('scroll', read, { passive: true });
  addEventListener('resize', () => { measure(); read(); });
  document.fonts.ready.then(() => { measured = ''; measure(); read(); });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  still.addEventListener('change', request);
  new MutationObserver(request).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  // Phones drop the GPU context in the background; build it again when it comes back.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
  canvas.addEventListener('webglcontextrestored', () => { gl = build(); request(); });

  return {
    run(on: boolean) {
      running = on;
      if (on) { measure(); read(); }
      else { cancelAnimationFrame(queued); queued = 0; }
    },
  };
}

const root = document.querySelector<HTMLElement>('[data-stage-root]');
if (root) mountView(root, start);
