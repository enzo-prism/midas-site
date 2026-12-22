import type { Field } from './signal-field';
import type { SignalMessage } from './signal.worker';

/** Hands the canvas to a worker, so building and animating the trails never blocks the page. */
function workerField(canvas: HTMLCanvasElement): Field {
  const worker = new Worker(new URL('./signal.worker.ts', import.meta.url), { type: 'module' });
  const send = (message: SignalMessage, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
  const offscreen = canvas.transferControlToOffscreen();
  send({ canvas: offscreen }, [offscreen]);
  return { layout: layout => send({ layout }), play: play => send({ play }) };
}

async function start(canvas: HTMLCanvasElement) {
  // Safari before 16.4 has no 2D OffscreenCanvas. It draws on the page instead.
  const offscreen = typeof OffscreenCanvas === 'function' && 'transferControlToOffscreen' in canvas
    && !!new OffscreenCanvas(1, 1).getContext('2d');
  const field = offscreen ? workerField(canvas)
    : (await import('./signal-field')).createField(canvas, document.createElement('canvas'));
  if (!field) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  const sync = () => field.play(visible && !document.hidden && !reduced.matches);
  new ResizeObserver(() => field.layout({ width: canvas.clientWidth, height: canvas.clientHeight, ratio: devicePixelRatio })).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
}

/** The trails are decoration, so they wait until the page itself has loaded. */
export function mountSignal(canvas: HTMLCanvasElement) {
  if (document.readyState === 'complete') void start(canvas);
  else window.addEventListener('load', () => void start(canvas), { once: true });
}
