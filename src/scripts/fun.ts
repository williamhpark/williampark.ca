import type { Frame, Point, Scene } from './canvas';
import { pluck } from './guitar';
import { Rider } from './rider';
import type { Sound } from './sound';

const BALL = 28;
const SNOW = 18;
const INK = '#13233a';

export class FunScene implements Scene {
  private strings = Array.from({ length: 6 }, () => ({ y: 0, force: 0, time: 0 }));
  private flakes = Array.from({ length: 110 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 1.5 + Math.random() * 3.2,
    sway: Math.random() * 6,
  }));
  private ball = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };
  private rider = new Rider([0], 0);
  private lastY: number | undefined;

  constructor(private readonly sound: Sound) {}

  resize(width: number, height: number, still: boolean) {
    this.strings.forEach((string, i) => (string.y = 94 + i * height * 0.065));
    this.ball = {
      x: width * 0.3,
      y: still ? height - SNOW - BALL : height * 0.55,
      vx: still ? 0 : 170,
      vy: 0,
      angle: 0,
    };
    const lines = [...this.strings.map(({ y }) => y), height - SNOW];
    this.rider = new Rider(lines, width, (line, jumped) => {
      if (line < this.strings.length) this.pluck(line, 0.5, jumped);
    });
    if (still) this.rider.x = width * 0.6;
  }

  draw(frame: Frame) {
    if (!frame.still || !this.rider.riding) this.rider.advance(frame.dt);
    this.drawStrings(frame);
    this.drawSnow(frame);
    if (!frame.still) this.moveBall(frame);
    this.drawRider(frame);
    this.drawBall(frame.ctx);
    return !this.rider.riding;
  }

  jump() {
    this.rider.jump();
  }

  press({ x, y }: Point) {
    const { rider } = this;
    if (Math.abs(rider.x - x) < 34 && y < rider.y + 10 && y > rider.y - 62) return this.jump();
    if (Math.hypot(this.ball.x - x, this.ball.y - y) < 60) {
      this.kick((this.ball.x - x) * 14 + (Math.random() - 0.5) * 200);
      return;
    }
    const string = this.strings.findIndex((s) => Math.abs(s.y - y) < 14);
    if (string >= 0) this.pluck(string, 1);
  }

  move({ y }: Point) {
    const last = this.lastY;
    this.lastY = y;
    if (last === undefined) return;
    this.strings.forEach((string, i) => {
      if (last < string.y !== y < string.y) this.pluck(i, Math.min(1, Math.abs(y - last) / 40));
    });
  }

  leave() {
    this.lastY = undefined;
  }

  kick(vx = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 200)) {
    this.ball.vx = vx;
    this.ball.vy = -700 - Math.random() * 260;
  }

  strum() {
    [5, 4, 3, 2, 1, 0].forEach((string, i) =>
      window.setTimeout(() => this.pluck(string, 0.8), i * 60),
    );
  }

  private pluck(i: number, force: number, aloud = true) {
    Object.assign(this.strings[i]!, { force: 4 + 9 * force, time: 0 });
    if (aloud) pluck(this.sound, i);
  }

  private drawStrings({ ctx, width, dt, still }: Frame) {
    ctx.strokeStyle = '#8a4b17';
    this.strings.forEach((string, i) => {
      string.time += dt;
      const reach = still ? 0 : string.force * Math.exp(-string.time * 1.9);
      const swing = Math.cos(string.time * (58 - i * 5));
      const ridden = this.rider.riding && this.rider.line === i;
      ctx.lineWidth = 1.2 + i * 0.6;
      ctx.beginPath();
      ctx.moveTo(0, string.y);
      for (let k = 1; k <= 80; k++) {
        const x = k / 80;
        const wave = Math.sin(Math.PI * x) + 0.25 * Math.sin(3 * Math.PI * x);
        const dip = ridden ? 5 * Math.exp(-(((x * width - this.rider.x) / 55) ** 2)) : 0;
        ctx.lineTo(x * width, string.y + reach * swing * wave + dip);
      }
      ctx.stroke();
    });
  }

  private drawSnow({ ctx, width, height, dt, still }: Frame) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, height - SNOW, width, SNOW + 1);
    for (const flake of this.flakes) {
      if (!still) {
        flake.y += ((24 + flake.size * 15) * dt) / height;
        flake.sway += dt;
        if (flake.y > 1) Object.assign(flake, { x: Math.random(), y: -0.02 });
      }
      ctx.beginPath();
      ctx.arc(flake.x * width + Math.sin(flake.sway) * 9, flake.y * height, flake.size, 0, 7);
      ctx.fill();
    }
  }

  private moveBall({ width, height, dt }: Frame) {
    const ball = this.ball;
    const floor = height - SNOW - BALL;
    ball.vy += 1400 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.angle += (ball.vx * dt) / BALL;
    if (ball.x < BALL || ball.x > width - BALL) {
      ball.x = Math.min(width - BALL, Math.max(BALL, ball.x));
      ball.vx *= -0.8;
    }
    if (ball.y < floor) return;
    ball.y = floor;
    ball.vy = ball.vy > 90 ? -ball.vy * 0.7 : 0;
    ball.vx *= ball.vy ? 0.93 : Math.exp(-dt * 1.2);
  }

  private drawRider({ ctx }: Frame) {
    const { x, y, facing, spin, riding } = this.rider;
    const crouch = riding ? 0 : 5;
    const line = (color: string, width: number, points: [number, number][]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.stroke();
    };
    ctx.save();
    ctx.translate(x, y + (riding && this.rider.line < this.strings.length ? 2 : -2));
    ctx.scale(facing, 1);
    ctx.translate(0, -24);
    ctx.rotate(spin * facing);
    ctx.translate(0, 24);
    ctx.lineCap = ctx.lineJoin = 'round';
    line('#e2572b', 5, [
      [-27, -8],
      [-21, -3],
      [21, -3],
      [27, -8],
    ]);
    line(INK, 7, [
      [-11, -7],
      [-9, -18 + crouch / 2],
      [-2, -24 + crouch],
      [8, -17 + crouch / 2],
      [11, -7],
    ]);
    line('#2f7d62', 13, [
      [-2, -27 + crouch],
      [3, -38 + crouch],
    ]);
    line('#2f7d62', 5.5, [
      [-14, -41 + crouch],
      [2, -39 + crouch],
      [18, -34 + crouch],
    ]);
    ctx.fillStyle = '#e8b893';
    ctx.beginPath();
    ctx.arc(7, -51 + crouch, 7.5, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#e2572b';
    ctx.beginPath();
    ctx.arc(6, -53 + crouch, 8.5, Math.PI * 0.95, Math.PI * 2.02);
    ctx.fill();
    line(INK, 4, [
      [8, -51 + crouch],
      [14, -51 + crouch],
    ]);
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D) {
    const patch = (size: number, turn: number, x: number, y: number) => {
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const t = turn + (k * 2 * Math.PI) / 5;
        ctx.lineTo(x + Math.cos(t) * size, y + Math.sin(t) * size);
      }
      ctx.fill();
    };
    ctx.save();
    ctx.translate(this.ball.x, this.ball.y);
    ctx.rotate(this.ball.angle);
    ctx.beginPath();
    ctx.arc(0, 0, BALL, 0, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    patch(BALL * 0.36, 0, 0, 0);
    for (let k = 0; k < 5; k++) {
      const t = (k * 2 * Math.PI) / 5;
      const [cos, sin] = [Math.cos(t) * BALL, Math.sin(t) * BALL];
      ctx.beginPath();
      ctx.moveTo(cos * 0.36, sin * 0.36);
      ctx.lineTo(cos * 0.75, sin * 0.75);
      ctx.stroke();
      patch(BALL * 0.34, t + Math.PI, cos * 0.98, sin * 0.98);
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, BALL - 1, 0, 7);
    ctx.stroke();
    ctx.restore();
  }
}
