// The plain / 3D switch. Plain is the page without its canvas: the reader can choose it, and gets it
// anyway without WebGL or in a very short window.
type Stage = { run(on: boolean): void } | null;

export function mountView(root: HTMLElement, start: (root: HTMLElement, canvas: HTMLCanvasElement) => Stage) {
  const canvas = root.querySelector('canvas');
  const button = root.querySelector<HTMLButtonElement>('[data-view-toggle]');
  if (!canvas || !button) return;
  const tall = matchMedia('(min-height: 520px)'); // sideways phones and heavy zoom get the plain page
  let plain = false;
  try { plain = localStorage.getItem('view') === 'plain'; } catch {}
  let stage: Stage | undefined; // built the first time 3D is shown

  const apply = () => {
    const wanted = !plain && tall.matches;
    root.classList.toggle('has-stage', wanted); // before start(): the canvas needs its size
    if (wanted && stage === undefined) stage = start(root, canvas);
    if (stage === null) root.classList.remove('has-stage'); // no WebGL: the plain page is the page
    stage?.run(wanted);
    if (!wanted) root.querySelectorAll('.is-on').forEach((el) => el.classList.remove('is-on'));
    button.hidden = stage === null || !tall.matches;
    const label = button.querySelector('[data-view-name]');
    if (label) label.textContent = plain ? '3D' : 'Plain';
  };

  button.addEventListener('click', () => {
    // Keep the reader's place: find the story they are in, switch, and go back to it.
    const scenes = [...root.querySelectorAll<HTMLElement>('[data-scene], [data-place], .prose > *')];
    const here = scenes.reduce((a, b) => (b.getBoundingClientRect().top <= innerHeight * 0.5 ? b : a));
    const height = here.getBoundingClientRect().top;
    plain = !plain;
    try { if (plain) localStorage.setItem('view', 'plain'); else localStorage.removeItem('view'); } catch {}
    apply();
    if (here === scenes[0]) scrollTo({ top: 0, behavior: 'instant' });
    else if (here.dataset.scene) here.scrollIntoView({ block: 'start', behavior: 'instant' });
    else scrollBy({ top: here.getBoundingClientRect().top - height, behavior: 'instant' }); // running text stays where it was on screen
  });
  tall.addEventListener('change', apply);
  apply();
}
