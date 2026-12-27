import { Campus, type Goose } from './campus';
import type { Frame, Point, Scene } from './canvas';

const DARK = '#2b2622';
const CREAM = '#f7f1e4';
const GOOSE = 0.52;
const FONT = "'Hanken Grotesk Variable', sans-serif";

export class SchoolScene implements Scene {
  campus = new Campus(400, 300, 1);
  honks = 0;
  private message = '';
  private time = 0;

  constructor(
    private readonly say: (message: string) => void,
    private readonly onHonk: () => void,
  ) {}

  resize(width: number, height: number) {
    const unit = Math.min(1.3, Math.max(0.68, Math.min(height / 420, width / 620)));
    const heard = () => {
      this.honks++;
      this.onHonk();
    };
    this.campus = new Campus(width, height, unit, heard, this.campus.wins);
  }

  draw({ ctx, width, height, dt, still }: Frame) {
    const { campus } = this;
    if (!still) this.time += dt;
    const busy = campus.advance(dt, still);
    if (campus.message !== this.message) this.say((this.message = campus.message));

    this.drawGround(ctx, width, height);
    this.drawBuilding(ctx);
    const things = [
      ...campus.geese.map((goose) => ({
        y: goose.y,
        draw: () => this.drawGoose(ctx, goose, still),
      })),
      { y: campus.student.y, draw: () => this.drawStudent(ctx) },
      ...this.trees(width).map((tree) => ({
        y: tree.y,
        draw: () => this.drawTree(ctx, tree),
      })),
    ];
    const lunch = campus.snack;
    if (lunch) things.push({ y: lunch.y, draw: () => this.drawLunch(ctx, lunch) });
    things.sort((a, b) => a.y - b.y).forEach((thing) => thing.draw());
    campus.geese.forEach((goose) => {
      if (goose.honking) this.drawHonk(ctx, goose, width);
    });
    return busy;
  }

  press(point: Point) {
    const goose = [...this.campus.geese]
      .sort((a, b) => b.y - a.y)
      .find((g) => {
        const size = this.campus.scale(g.y) * GOOSE;
        const reach = Math.max(22, 62 * size);
        return Math.abs(point.x - g.x) < reach && point.y < g.y + 8 && point.y > g.y - 140 * size;
      });
    if (goose) this.campus.honk(goose);
    else this.campus.walkTo(point.y < this.campus.door.y ? this.campus.door : point);
  }

  private drawGround(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const { horizon, pond, start, door, unit } = this.campus;
    ctx.fillStyle = '#5b8f49';
    ctx.beginPath();
    ctx.moveTo(0, horizon + 6);
    ctx.quadraticCurveTo(w * 0.3, horizon - 26 * unit, w * 0.62, horizon);
    ctx.quadraticCurveTo(w * 0.85, horizon + 10, w, horizon - 6);
    ctx.lineTo(w, h + 1);
    ctx.lineTo(0, h + 1);
    ctx.fill();

    // The path widens as it comes towards you.
    ctx.fillStyle = '#e3cf9d';
    const near = 26 * unit;
    const far = 13 * unit;
    ctx.beginPath();
    ctx.moveTo(-5, start.y - near * 0.7);
    ctx.bezierCurveTo(w * 0.45, start.y - near, w * 0.5, door.y + 70 * unit, door.x - far, door.y);
    ctx.lineTo(door.x + far, door.y);
    ctx.bezierCurveTo(
      w * 0.62,
      door.y + 90 * unit,
      w * 0.52,
      start.y + near * 0.5,
      -5,
      start.y + near,
    );
    ctx.fill();

    const water = (grow: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(pond.x, pond.y, pond.rx + grow, pond.ry + grow, 0, 0, 7);
      ctx.fill();
    };
    water(4 * unit, '#47743a');
    water(0, '#8fc7dc');
    ctx.strokeStyle = '#c4e4ee';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const [x, y, length] of [
      [-0.5, -0.25, 0.3],
      [0.15, 0.35, 0.36],
      [0.3, -0.4, 0.22],
    ] as const) {
      const drift = Math.sin(this.time * 0.8 + x * 5) * 5;
      ctx.beginPath();
      ctx.moveTo(pond.x + x * pond.rx + drift, pond.y + y * pond.ry);
      ctx.lineTo(pond.x + (x + length) * pond.rx + drift, pond.y + y * pond.ry);
      ctx.stroke();
    }
  }

  private drawBuilding(ctx: CanvasRenderingContext2D) {
    const { door, unit, width } = this.campus;
    const left = door.x - 118 * unit;
    const right = Math.max(width + 2, door.x + 60 * unit);
    const top = door.y - 104 * unit;
    ctx.fillStyle = '#b4593f';
    ctx.fillRect(left, top, right - left, door.y - top);
    ctx.fillStyle = '#8f4230';
    ctx.fillRect(left - 5 * unit, top - 8 * unit, right - left + 10, 10 * unit);
    ctx.fillStyle = '#ffe9a8';
    for (const row of [16, 58]) {
      for (let x = left + 14 * unit; x < right - 18 * unit; x += 34 * unit) {
        if (row > 20 && Math.abs(x + 11 * unit - door.x) < 40 * unit) continue;
        ctx.fillRect(x, top + row * unit, 22 * unit, 24 * unit);
      }
    }
    ctx.fillStyle = DARK;
    ctx.fillRect(door.x - 17 * unit, door.y - 40 * unit, 34 * unit, 40 * unit);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(door.x - 27 * unit, door.y - 60 * unit, 54 * unit, 18 * unit, 3);
    ctx.fill();
    ctx.fillStyle = DARK;
    ctx.font = `600 ${Math.round(14 * unit)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Class', door.x, door.y - 50.5 * unit);
    ctx.textBaseline = 'alphabetic';
  }

  private trees(width: number) {
    const { horizon, height, unit } = this.campus;
    return [
      { x: width * 0.05, y: horizon + 12 * unit, color: '#d9772f' },
      { x: width * 0.14, y: horizon + 4 * unit, color: '#3f6d34' },
      { x: width * 0.53, y: horizon + 8 * unit, color: '#c9502f' },
      { x: width * 0.93, y: horizon + (height - horizon) * 0.72, color: '#e09a2f' },
    ];
  }

  private drawTree(ctx: CanvasRenderingContext2D, tree: Point & { color: string }) {
    const size = this.campus.scale(tree.y);
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.scale(size, size);
    this.drawShadow(ctx, 34);
    ctx.fillStyle = '#6b4a33';
    ctx.fillRect(-5, -46, 10, 46);
    ctx.fillStyle = tree.color;
    for (const [x, y, r] of [
      [-18, -62, 24],
      [18, -64, 25],
      [0, -88, 28],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLunch(ctx: CanvasRenderingContext2D, lunch: Point & { left: number }) {
    const size = this.campus.scale(lunch.y) * 1.15;
    const shape = (color: string, points: [number, number][]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fill();
    };
    const circle = (color: string, x: number, y: number, r: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    };
    ctx.save();
    ctx.translate(lunch.x, lunch.y);
    ctx.scale(size, size);
    this.drawShadow(ctx, 44);

    // A paper bag on its side.
    shape('#c99a62', [
      [-46, -24],
      [-14, -27],
      [-10, -20],
      [-15, -13],
      [-10, -6],
      [-15, 1],
      [-46, 0],
    ]);
    shape('#a87b48', [
      [-14, -27],
      [-10, -20],
      [-15, -13],
      [-10, -6],
      [-15, 1],
      [-22, -12],
    ]);

    // The geese finish the apple first, then the sandwich.
    if (lunch.left > 3) {
      circle('#d8392b', 34, -8, 9);
      circle('#ee6a55', 31, -11, 2.5);
      ctx.strokeStyle = '#5b3d28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(34, -16);
      ctx.lineTo(36, -21);
      ctx.stroke();
    }
    if (lunch.left > 1.2) {
      for (const [color, top, bottom] of [
        ['#e9bd7c', 0, -6],
        ['#f4d35e', -6, -9],
        ['#d9534a', -9, -12],
        ['#6fb84a', -12, -16],
        ['#e9bd7c', -16, -23],
      ] as const) {
        shape(color, [
          [-7, top],
          [23, top],
          [23, bottom],
          [-7, bottom],
        ]);
      }
      shape('#f8e3b8', [
        [-7, -23],
        [23, -23],
        [12, -32],
      ]);
    } else {
      for (const [x, y] of [
        [-2, -2],
        [6, 1],
        [13, -3],
        [20, 0],
      ] as const)
        circle('#e9bd7c', x, y, 2);
    }
    ctx.restore();
  }

  private drawStudent(ctx: CanvasRenderingContext2D) {
    const { student } = this.campus;
    if (student.state === 'inside') return;
    const size = this.campus.scale(student.y) * 0.86;
    const swing = student.goal ? Math.sin(student.stride) * 13 : 0;
    const scared = student.state === 'fleeing';
    ctx.save();
    ctx.translate(student.x, student.y);
    ctx.scale(student.facing * size, size);
    this.drawShadow(ctx, 22);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#26344f';
    ctx.lineWidth = 9;
    for (const side of [swing, -swing]) {
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(side, -4);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8452f';
    ctx.beginPath();
    ctx.roundRect(-25, -76, 18, 34, 7);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(-14, -80, 28, 46, 11);
    ctx.fill();
    ctx.strokeStyle = '#ddd2bb';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(1, -69);
    if (scared) ctx.lineTo(14, -98);
    else ctx.lineTo(4 - swing * 0.8, -46);
    ctx.stroke();
    ctx.fillStyle = '#e8b893';
    ctx.beginPath();
    ctx.arc(2, -95, 15, 0, 7);
    ctx.fill();
    ctx.fillStyle = DARK;
    ctx.beginPath();
    ctx.arc(0, -98, 16, Math.PI * 0.82, Math.PI * 1.88);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(9, -94, scared ? 2.8 : 1.9, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  private drawShadow(ctx: CanvasRenderingContext2D, width: number) {
    ctx.fillStyle = 'rgb(20 50 20 / 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, width, width * 0.2, 0, 0, 7);
    ctx.fill();
  }

  private drawHonk(ctx: CanvasRenderingContext2D, goose: Goose, width: number) {
    const size = this.campus.scale(goose.y) * GOOSE;
    ctx.fillStyle = '#12201b';
    ctx.font = `700 ${Math.round(15 + 18 * size)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffd84d';
    const x = Math.min(width - 40, Math.max(40, goose.x + goose.facing * 40 * size));
    const y = Math.max(24, goose.y - 142 * size);
    ctx.strokeText('Honk!', x, y);
    ctx.fillText('Honk!', x, y);
  }

  private drawGoose(ctx: CanvasRenderingContext2D, goose: Goose, still: boolean) {
    const loud = goose.honking > 0 || goose.mood === 'angry';
    const swimming = this.campus.inPond(goose);
    const eating = goose.mood === 'eating' && !goose.moving;
    const size = this.campus.scale(goose.y) * GOOSE;
    const step = goose.moving ? Math.sin(goose.stride) * 9 : 0;
    const hop = goose.honking && !still ? -Math.abs(Math.sin(goose.honking * 14)) * 7 : 0;
    const oval = (x: number, y: number, rx: number, ry: number, turn: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, turn, 0, 7);
      ctx.fill();
    };
    const shape = (points: [number, number][]) => {
      ctx.fillStyle = DARK;
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.fill();
    };

    ctx.save();
    ctx.translate(goose.x, goose.y);
    ctx.scale(goose.facing * size, size);
    if (swimming) ctx.translate(0, 32);
    else this.drawShadow(ctx, 46);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 4;
    for (const [x, swing] of swimming
      ? []
      : ([
          [-5, step],
          [6, -step],
        ] as const)) {
      ctx.beginPath();
      ctx.moveTo(x, -34);
      ctx.lineTo(x + swing, -1);
      ctx.lineTo(x + swing + 9, -1);
      ctx.stroke();
    }

    ctx.translate(0, hop);
    shape([
      [-34, -66],
      [-68, -70],
      [-36, -44],
    ]);
    oval(0, -54, 44, 25, -0.1, '#8d7862');
    oval(-28, -44, 16, 12, 0.3, CREAM);
    oval(27, -51, 18, 18, 0, '#d8c8ae');
    oval(-8, -59, 31, 14, -0.12, '#6f5d4b');

    const x = eating ? 74 : loud ? 62 : 47;
    const y = eating ? -18 : loud ? -112 : -124;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(32, -62);
    if (eating) ctx.bezierCurveTo(52, -78, 72, -60, x - 5, y - 4);
    else ctx.bezierCurveTo(52, -78, 32, -100, x - 5, y + 4);
    ctx.stroke();
    oval(x, y, 14, 10.5, 0, DARK);
    oval(x - 4, y + 4, 6.5, 6, 0, CREAM);
    oval(x + 5, y - 3, 1.8, 1.8, 0, CREAM);
    shape(
      loud
        ? [
            [x + 11, y - 5],
            [x + 31, y - 8],
            [x + 12, y + 1],
            [x + 28, y + 11],
            [x + 8, y + 7],
          ]
        : [
            [x + 11, y - 5],
            [x + 30, y + 2],
            [x + 11, y + 6],
          ],
    );
    ctx.restore();
  }
}
