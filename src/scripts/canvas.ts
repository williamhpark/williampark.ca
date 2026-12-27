export interface Point {
  x: number;
  y: number;
}

export interface Box extends Point {
  width: number;
  height: number;
}

export const FONT = "'Hanken Grotesk Variable', sans-serif";

export interface Frame {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dt: number;
  still: boolean;
}

export interface Scene {
  resize(width: number, height: number, still: boolean): void;
  draw(frame: Frame): boolean;
  press?(point: Point): void;
  move?(point: Point): void;
  leave?(): void;
}

export interface Player {
  start(): void;
  stop(): void;
  wake(): void;
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const isStill = () => reducedMotion.matches;

export function play(canvas: HTMLCanvasElement, scene: Scene): Player {
  const ctx = canvas.getContext('2d')!;
  let request = 0;
  let last = 0;
  let running = false;
  let width = 0;
  let height = 0;

  const fit = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    if (clientWidth === width && clientHeight === height) return;
    width = clientWidth;
    height = clientHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scene.resize(width, height, isStill());
    wake();
  };

  const tick = (now: number) => {
    request = 0;
    if (!running || !width) return;
    const dt = Math.min(0.033, last ? (now - last) / 1000 : 0.016);
    last = now;
    ctx.clearRect(0, 0, width, height);
    const needsFrames = scene.draw({ ctx, width, height, dt, still: isStill() });
    if (needsFrames || !isStill()) request = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (!running || request) return;
    last = 0;
    request = requestAnimationFrame(tick);
  };

  const point = (event: PointerEvent): Point => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  canvas.addEventListener('pointerdown', (event) => {
    scene.press?.(point(event));
    wake();
  });
  canvas.addEventListener('pointermove', (event) => {
    scene.move?.(point(event));
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    scene.leave?.();
    wake();
  });
  new ResizeObserver(fit).observe(canvas);
  reducedMotion.addEventListener('change', wake);

  return {
    start() {
      running = true;
      fit();
      wake();
    },
    stop() {
      running = false;
      cancelAnimationFrame(request);
      request = 0;
    },
    wake,
  };
}
