const settleMs = 80;
interface Size { width: number; height: number }
type SizeMode = 'inline' | 'full' | 'fixed';
interface SizeReporter {
  configure: (mode: SizeMode, maxHeight?: number) => void;
  redraw: () => void; retry: () => void; stop: () => void;
}

export function watchSize(surface: HTMLElement, request: (width: number, height: number) => Promise<boolean>, rejected: () => void): SizeReporter {
  const doc = surface.ownerDocument, win = doc.defaultView;
  if (!win) return { configure: () => undefined, redraw: () => undefined, retry: () => undefined, stop: () => undefined };
  let frame = 0, busy = false, paused = false, alive = true;
  let pending = false, committed = false;
  let mode: SizeMode | undefined, maxHeight: number | undefined, generation = 0;
  let last: Size | undefined, candidate: Size | undefined, timer = 0;
  const resetCandidate = (): void => {
    win.clearTimeout(timer); timer = 0; candidate = undefined;
  };
  const schedule = (redraw: boolean): void => {
    if (!alive || paused || !mode || mode === 'fixed') return;
    pending = true;
    committed = committed || redraw;
    if (busy || frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      pending = false;
      const rect = surface.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) { resetCandidate(); return; }
      // The host allocates the iframe width, including its scrollbar. Feeding back a child
      // or scrollport width lets every host acknowledgement take another gutter off it.
      const width = Math.ceil(win.parent !== win ? win.innerWidth : rect.width);
      const contentHeight = Math.ceil(Math.max(rect.height, surface.scrollHeight));
      let height = contentHeight;
      // Keep the larger pixel at a rounding boundary; never round down and clip content.
      if (last?.width === width && last.height === height + 1) height = last.height;
      if (candidate?.width === width && candidate.height === height + 1) height = candidate.height;
      if (maxHeight !== undefined) height = Math.min(height, maxHeight);
      if (width <= 0 || height <= 0 || (win.parent !== win && contentHeight <= win.innerHeight && surface.querySelector('[data-hub-opening]'))) {
        resetCandidate(); return;
      }
      if (!committed && last?.width === width && last.height === height) { resetCandidate(); return; }
      if (width !== candidate?.width || height !== candidate.height) {
        resetCandidate();
        candidate = { width, height };
        timer = win.setTimeout(() => { timer = 0; schedule(false); }, settleMs);
        return;
      }
      if (timer) return;
      resetCandidate();
      committed = false;
      last = { width, height };
      busy = true;
      const issuedIn = generation;
      const done = (accepted: boolean): void => {
        busy = false;
        if (!alive) return;
        if (!accepted && issuedIn === generation) {
          paused = true;
          pending = committed = false;
          rejected();
        } else if (pending) schedule(!accepted);
      };
      request(width, height).then(done, () => done(false));
    });
  };
  const layout = (): void => schedule(false);
  const configure = (next: SizeMode, limit?: number): void => {
    const changedMode = mode !== next;
    if (!changedMode && maxHeight === limit) return;
    const force = changedMode || paused;
    if (changedMode) {
      // Discard the old mode's geometry, not its in-flight transport slot.
      win.cancelAnimationFrame(frame); frame = 0; resetCandidate();
      pending = committed = false; last = undefined;
    }
    mode = next; maxHeight = limit; generation++; paused = false;
    schedule(force);
  };
  const resize = win.ResizeObserver && new win.ResizeObserver(layout);
  resize?.observe(surface);
  const mutation = new win.MutationObserver(records => schedule(records.some(r => r.type !== 'attributes')));
  mutation.observe(surface, { subtree: true, childList: true, characterData: true, attributes: true });
  surface.addEventListener('load', layout, true);
  win.addEventListener('resize', layout);
  doc.fonts?.addEventListener('loadingdone', layout);
  return { configure, redraw: () => schedule(true), retry: () => { paused = false; schedule(true); }, stop: () => {
    alive = false; mutation.disconnect(); resize?.disconnect(); win.cancelAnimationFrame(frame); resetCandidate();
    surface.removeEventListener('load', layout, true); win.removeEventListener('resize', layout);
    doc.fonts?.removeEventListener('loadingdone', layout);
  } };
}
