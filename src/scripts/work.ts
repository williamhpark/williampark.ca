import type { Frame, Point, Scene } from './canvas';
import { CAPACITY, Fleet, type FleetEvent } from './fleet';

const COLORS = ['#8cc3ac', '#d5e3a6', '#9cc9de', '#f1cd84'];
const FONT = "'Hanken Grotesk Variable', sans-serif";
const TRAY = 46;
const RACK_PADDING = 7;

interface Box extends Point {
  width: number;
  height: number;
}

export class WorkScene implements Scene {
  fleet = new Fleet(1, 1);
  private blocks: Box[] = [];
  private hovered = -1;
  private time = 0;
  private status = '';
  private rack = { left: 0, width: 0, gap: 0, row: 0 };

  constructor(
    private readonly say: (status: string) => void,
    private readonly onEvent: (event: FleetEvent, size: number) => void,
  ) {}

  resize(width: number, height: number) {
    const left = Math.min(68, Math.max(20, width * 0.05));
    const space = width - left * 2;
    const racks = Math.max(2, Math.round(space / 200));
    const gap = racks > 2 ? 18 : 12;
    const tall = height - TRAY - RACK_PADDING * 2;
    const slots = Math.max(6, Math.min(14, Math.floor(tall / 34)));
    this.rack = { left, gap, width: (space - gap * (racks - 1)) / racks, row: tall / slots };
    if (racks !== this.fleet.racks || slots !== this.fleet.slots)
      this.fleet = new Fleet(racks, slots, this.onEvent);
    this.blocks = this.targets(width, height);
  }

  draw({ ctx, width, height, dt, still }: Frame) {
    this.time += dt;
    this.fleet.advance(dt);
    if (this.fleet.status !== this.status) this.say((this.status = this.fleet.status));

    for (let r = 0; r < this.fleet.racks; r++) this.drawRack(ctx, r);
    this.fleet.machines.forEach((_, i) => this.drawMachine(ctx, i, still));
    this.drawJobs(ctx, this.targets(width, height), still ? 1 : 1 - Math.exp(-dt * 9));
    if (this.fleet.waiting.length) {
      ctx.fillStyle = '#eef5ef';
      ctx.font = `500 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Waiting', this.rack.left, height - TRAY / 2);
    }
    return !this.fleet.settled;
  }

  press(point: Point) {
    this.fleet.break(this.at(point));
  }

  move(point: Point) {
    this.hovered = this.at(point);
  }

  leave() {
    this.hovered = -1;
  }

  private drawRack(ctx: CanvasRenderingContext2D, r: number) {
    const { left, width, gap, row } = this.rack;
    ctx.fillStyle = '#0a241d';
    ctx.beginPath();
    ctx.roundRect(left + r * (width + gap), 0, width, row * this.fleet.slots + RACK_PADDING * 2, 6);
    ctx.fill();
  }

  private drawMachine(ctx: CanvasRenderingContext2D, i: number, still: boolean) {
    const { state } = this.fleet.machines[i]!;
    const face = this.face(i);
    const middle = face.y + face.height / 2;
    ctx.fillStyle = state !== 'up' ? '#14332a' : i === this.hovered ? '#357563' : '#1f5041';
    ctx.beginPath();
    ctx.roundRect(face.x, face.y, face.width, face.height, 3);
    ctx.fill();

    const blink = still || Math.sin(this.time * 9) > -0.2;
    const busy = still || Math.sin(this.time * (5 + (i % 7)) + i * 2) > -0.7;
    ctx.fillStyle = { up: '#7ee2a8', silent: '#ff7a55', restarting: '#ffc65c' }[state];
    ctx.globalAlpha = (state === 'up' ? busy : blink) ? 1 : 0.3;
    ctx.beginPath();
    ctx.arc(face.x + 11, middle, 3, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;

    const bay = this.bay(i);
    if (state === 'restarting') {
      ctx.fillStyle = '#ffd68a';
      ctx.font = `500 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Restarting', bay.x, middle + 0.5);
      return;
    }
    ctx.strokeStyle = '#2d6553';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let n = 0; n <= CAPACITY; n++) {
      const x = Math.round(bay.x + (bay.width * n) / CAPACITY) + 0.5;
      ctx.moveTo(x, bay.y + bay.height - 3);
      ctx.lineTo(x, bay.y + bay.height);
    }
    ctx.stroke();
  }

  private drawJobs(ctx: CanvasRenderingContext2D, targets: Box[], pull: number) {
    this.fleet.jobs.forEach((job, i) => {
      const block = this.blocks[i]!;
      const target = targets[i]!;
      block.x += (target.x - block.x) * pull;
      block.y += (target.y - block.y) * pull;
      block.width += (target.width - block.width) * pull;
      const stalled =
        job.machine !== undefined && this.fleet.machines[job.machine]?.state === 'silent';
      ctx.globalAlpha = stalled ? 0.3 : 1;
      ctx.fillStyle = COLORS[i % COLORS.length]!;
      ctx.beginPath();
      ctx.roundRect(block.x + 0.75, block.y, Math.max(1, block.width - 1.5), block.height, 2.5);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  /** Where each job belongs: side by side in its machine, or in the waiting tray. */
  private targets(width: number, height: number): Box[] {
    const filled = this.fleet.machines.map(() => 0);
    const trayStart = this.rack.left + 72;
    const queued = this.fleet.waiting.reduce((sum, job) => sum + job.size, 0);
    const trayUnit = Math.min(
      this.bay(0).width / CAPACITY,
      (width - this.rack.left - trayStart) / Math.max(1, queued),
    );
    let tray = trayStart;
    return this.fleet.jobs.map((job) => {
      const bay = this.bay(job.machine ?? 0);
      const unit = bay.width / CAPACITY;
      const size = { width: unit * job.size, height: bay.height };
      if (job.machine === undefined) {
        const x = tray;
        size.width = trayUnit * job.size;
        tray += size.width;
        return { x, y: height - TRAY / 2 - bay.height / 2, ...size };
      }
      const x = bay.x + unit * filled[job.machine]!;
      filled[job.machine]! += job.size;
      return { x, y: bay.y, ...size };
    });
  }

  private face(i: number): Box {
    const { rack, slot } = this.fleet.machines[i]!;
    const { left, width, gap, row } = this.rack;
    return {
      x: left + rack * (width + gap) + RACK_PADDING,
      y: RACK_PADDING + slot * row + 1.5,
      width: width - RACK_PADDING * 2,
      height: row - 3,
    };
  }

  private bay(i: number): Box {
    const face = this.face(i);
    const height = Math.min(16, face.height - 12);
    return {
      x: face.x + 22,
      y: face.y + (face.height - height) / 2,
      width: face.width - 30,
      height,
    };
  }

  private at({ x, y }: Point) {
    return this.fleet.machines.findIndex((_, i) => {
      const face = this.face(i);
      return (
        x >= face.x &&
        x <= face.x + face.width &&
        y >= face.y - 1.5 &&
        y < face.y + face.height + 1.5
      );
    });
  }
}
