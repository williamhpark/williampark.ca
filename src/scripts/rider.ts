const SPEED = 190;
const HOP = 0.62;
const EDGE = 34;

/** A snowboarder who rides each guitar string in turn, then the snow, then starts again. */
export class Rider {
  /** Which line they're on. The last one is the snow. */
  line = 0;
  x = -EDGE;
  y = 0;
  facing: 1 | -1 = 1;
  spin = 0;
  private hop: { from: number; time: number; flip: number } | undefined;

  constructor(
    private readonly lines: number[],
    private readonly width: number,
    private readonly onLand: (line: number, jumped: boolean) => void = () => {},
  ) {
    this.y = lines[0]!;
  }

  get riding() {
    return !this.hop;
  }

  private get onSnow() {
    return this.line === this.lines.length - 1;
  }

  /** A trick jump down to the next line. */
  jump() {
    if (this.riding && !this.onSnow) this.leave(this.facing);
  }

  advance(dt: number) {
    this.x += this.facing * SPEED * dt * (this.hop ? 0.5 : 1);
    if (this.hop) return this.fly(this.hop, dt);
    this.y = this.lines[this.line]!;
    const { facing, x, width } = this;
    if (this.onSnow) {
      if (x < -EDGE * 2 || x > width + EDGE * 2) this.restart();
    } else if (facing === 1 ? x > width - EDGE : x < EDGE) {
      this.facing = facing === 1 ? -1 : 1;
      this.leave(0);
    }
  }

  private fly(hop: NonNullable<Rider['hop']>, dt: number) {
    hop.time = Math.min(1, hop.time + dt / HOP);
    const { time, from, flip } = hop;
    const to = this.lines[this.line]!;
    const height = flip ? 30 : 18;
    this.y = from + (to - from) * time * time - Math.sin(Math.PI * time) * height;
    this.spin = flip * Math.PI * 2 * time;
    if (time < 1) return;
    this.spin = 0;
    this.y = to;
    this.hop = undefined;
    this.onLand(this.line, flip !== 0);
  }

  private leave(flip: number) {
    this.hop = { from: this.y, time: 0, flip };
    this.line++;
  }

  private restart() {
    this.line = 0;
    this.facing = 1;
    this.x = -EDGE;
    this.y = this.lines[0]!;
    this.onLand(0, false);
  }
}
