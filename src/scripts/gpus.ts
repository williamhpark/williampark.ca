import type { Frame, Point, Scene } from './canvas';
import type { FleetEvent } from './fleet';
import { GPUS_PER_MACHINE, Training } from './training';

const FONT = "'Hanken Grotesk Variable', sans-serif";
const TOP = 44;
const ACROSS = GPUS_PER_MACHINE / 2;

interface Box extends Point {
  width: number;
  height: number;
}

export class GpuScene implements Scene {
  training = new Training(1);
  private hovered = -1;
  private time = 0;
  private glow = 1;
  private status = '';
  private said = '';
  private grid = { left: 0, columns: 1, width: 0, height: 0, gap: 14 };

  constructor(
    private readonly say: (status: string) => void,
    private readonly onLearn: (training: Training) => void,
    private readonly onEvent: (event: FleetEvent, size: number) => void,
  ) {}

  resize(width: number, height: number) {
    const left = Math.min(68, Math.max(20, width * 0.05));
    const space = width - left * 2;
    const columns = Math.max(2, Math.round(space / 200));
    const gap = columns > 2 ? 14 : 10;
    const cell = (space - gap * (columns - 1)) / columns;
    const tall = height - TOP - 24;
    const rows = Math.max(2, Math.round((tall + gap) / (cell * 0.56 + gap)));
    this.grid = { left, columns, gap, width: cell, height: (tall - gap * (rows - 1)) / rows };
    if (this.training.machines !== columns * rows)
      this.training = new Training(columns * rows, this.onEvent);
  }

  draw({ ctx, width, dt, still }: Frame) {
    const { training } = this;
    training.advance(dt);
    if (training.status !== this.status) this.say((this.status = training.status));

    const said = `${training.question} ${training.stage} ${training.phase}`;
    if (said !== this.said) {
      this.said = said;
      this.onLearn(training);
    }

    const working = training.phase === 'training';
    this.time += dt;
    // Every chip brightens and dims together, because they really do work in step.
    const beat = still ? 0.8 : 0.5 + 0.5 * Math.sin(this.time * 7);
    const target = working ? 0.45 + 0.55 * beat : training.phase === 'done' ? 1 : 0.12;
    this.glow += (target - this.glow) * (still ? 1 : 1 - Math.exp(-dt * 14));

    this.drawProgress(ctx, width);
    for (let m = 0; m < training.machines; m++) this.drawMachine(ctx, m, still);
    return true;
  }

  press(point: Point) {
    this.training.break(this.at(point));
  }

  move(point: Point) {
    this.hovered = this.at(point);
  }

  leave() {
    this.hovered = -1;
  }

  private drawProgress(ctx: CanvasRenderingContext2D, width: number) {
    const { left } = this.grid;
    const { progress, saved } = this.training;
    const long = width - left * 2;
    const bar = (amount: number, color: string) => {
      if (amount <= 0) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(left, 8, Math.max(12, long * amount), 12, 6);
      ctx.fill();
    };
    bar(1, '#0a241d');
    bar(progress, '#7ee2a8');
    if (!saved) return;
    const x = left + long * saved;
    ctx.fillStyle = '#ffd68a';
    ctx.fillRect(x - 1.5, 3, 3, 22);
    ctx.font = `500 13px ${FONT}`;
    ctx.textAlign = saved > 0.85 ? 'right' : 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Saved', x, 27);
  }

  private drawMachine(ctx: CanvasRenderingContext2D, m: number, still: boolean) {
    const box = this.machine(m);
    ctx.fillStyle = '#0a241d';
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 8);
    ctx.fill();
    if (this.training.isSwapping(m)) {
      ctx.fillStyle = '#ffd68a';
      ctx.font = `500 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Swapping', box.x + box.width / 2, box.y + box.height / 2);
      return;
    }
    for (let g = 0; g < GPUS_PER_MACHINE; g++) this.drawGpu(ctx, m * GPUS_PER_MACHINE + g, still);
  }

  private drawGpu(ctx: CanvasRenderingContext2D, gpu: number, still: boolean) {
    const { x, y, width, height } = this.gpu(gpu);
    const broken = this.training.broken.has(gpu);
    ctx.fillStyle = gpu === this.hovered && !broken ? '#357563' : '#1f5041';
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 4);
    ctx.fill();

    const core = Math.min(width, height) * 0.5;
    const cx = x + width / 2;
    const cy = y + height / 2;
    if (broken) {
      ctx.globalAlpha = still || Math.sin(this.time * 9) > -0.3 ? 1 : 0.35;
      ctx.strokeStyle = '#ff7a55';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - core / 2, cy - core / 2);
      ctx.lineTo(cx + core / 2, cy + core / 2);
      ctx.moveTo(cx + core / 2, cy - core / 2);
      ctx.lineTo(cx - core / 2, cy + core / 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = this.glow;
      ctx.fillStyle = '#7ee2a8';
      ctx.beginPath();
      ctx.roundRect(cx - core / 2, cy - core / 2, core, core, 3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private machine(m: number): Box {
    const { left, columns, width, height, gap } = this.grid;
    return {
      x: left + (m % columns) * (width + gap),
      y: TOP + Math.floor(m / columns) * (height + gap),
      width,
      height,
    };
  }

  private gpu(gpu: number): Box {
    const box = this.machine(Math.floor(gpu / GPUS_PER_MACHINE));
    const place = gpu % GPUS_PER_MACHINE;
    const pad = 7;
    const gap = 5;
    const width = (box.width - pad * 2 - gap * (ACROSS - 1)) / ACROSS;
    const height = (box.height - pad * 2 - gap) / 2;
    return {
      x: box.x + pad + (place % ACROSS) * (width + gap),
      y: box.y + pad + Math.floor(place / ACROSS) * (height + gap),
      width,
      height,
    };
  }

  private at({ x, y }: Point) {
    for (let gpu = 0; gpu < this.training.gpus; gpu++) {
      const box = this.gpu(gpu);
      const inside = x >= box.x - 2.5 && x <= box.x + box.width + 2.5;
      if (inside && y >= box.y - 2.5 && y <= box.y + box.height + 2.5) return gpu;
    }
    return -1;
  }
}
