import type { Point } from './canvas';

export interface Goose extends Point {
  goal: Point;
  mood: 'calm' | 'angry' | 'eating';
  /** Seconds left before an angry goose gives up, or before a calm one can be upset again. */
  patience: number;
  honking: number;
  facing: 1 | -1;
  stride: number;
  moving: boolean;
}

export interface Student extends Point {
  goal: Point | undefined;
  state: 'free' | 'fleeing' | 'inside';
  timer: number;
  facing: 1 | -1;
  stride: number;
}

const WALK = 118;
const FLEE = 420;
const STROLL = 24;
const CHASE = 96;
const NOTICE = 58;
const CATCH = 22;
/** An angry goose honks a warning before it charges. */
const TEMPER = 2.4;
const CHARGE = 1.7;
const MOST_GEESE = 7;
const TIMES = ['once', 'twice'];

/** A student trying to reach class across a field of territorial geese. */
export class Campus {
  readonly horizon: number;
  readonly start: Point;
  readonly door: Point;
  readonly pond: { x: number; y: number; rx: number; ry: number };
  readonly student: Student;
  readonly geese: Goose[] = [];
  snack: (Point & { left: number }) | undefined;
  message = 'You’re late for class.';

  constructor(
    readonly width: number,
    readonly height: number,
    readonly unit: number,
    private readonly onHonk: () => void = () => {},
    public wins = 0,
    private readonly random = Math.random,
  ) {
    const ground = height * 0.64;
    this.horizon = height - ground;
    this.start = { x: Math.max(34, width * 0.08), y: height - ground * 0.1 };
    this.door = { x: width - Math.max(58 * unit, width * 0.12), y: this.horizon + ground * 0.12 };
    this.pond = {
      x: width * 0.27,
      y: this.horizon + ground * 0.32,
      rx: width * 0.16,
      ry: ground * 0.13,
    };
    this.student = {
      ...this.start,
      goal: undefined,
      state: 'free',
      timer: 0,
      facing: 1,
      stride: 0,
    };
    while (this.geese.length < Math.min(MOST_GEESE, 2 + wins)) this.addGoose();
  }

  /** Things further away look smaller. */
  scale(y: number) {
    return this.unit * (0.66 + (0.44 * (y - this.horizon)) / (this.height - this.horizon));
  }

  walkTo(point: Point) {
    if (this.student.state !== 'free') return;
    this.student.goal = {
      x: Math.min(this.width - 16, Math.max(16, point.x)),
      y: Math.min(this.height - 8, Math.max(this.door.y, point.y)),
    };
  }

  dropSnack() {
    if (this.snack || this.student.state !== 'free') return;
    this.snack = { x: this.student.x, y: this.student.y, left: 6 };
    this.message = 'The geese are busy with your lunch.';
    for (const goose of this.geese) {
      if (this.distance(goose, this.snack) > 330 * this.unit) continue;
      goose.mood = 'eating';
      goose.goal = {
        x: this.snack.x + (this.random() - 0.5) * 70 * this.unit,
        y: Math.min(this.height - 6, this.snack.y + (this.random() - 0.5) * 24 * this.unit),
      };
    }
  }

  honk(goose = this.geese[Math.floor(this.random() * this.geese.length)]) {
    if (!goose) return;
    goose.honking = 0.9;
    this.onHonk();
  }

  /** Moves everything on. Returns true while something the visitor started is still happening. */
  advance(dt: number, still = false): boolean {
    if (this.snack && (this.snack.left -= dt) <= 0) {
      this.snack = undefined;
      for (const goose of this.geese) if (goose.mood === 'eating') this.calm(goose);
    }
    this.moveStudent(dt);
    for (const goose of this.geese) this.moveGoose(goose, dt, still);
    return (
      this.student.goal !== undefined ||
      this.student.state !== 'free' ||
      this.snack !== undefined ||
      this.geese.some((goose) => goose.honking > 0 || goose.mood !== 'calm')
    );
  }

  inPond({ x, y }: Point, margin = 0) {
    const { rx, ry } = this.pond;
    return Math.hypot((x - this.pond.x) / (rx + margin), (y - this.pond.y) / (ry + margin)) < 1;
  }

  /** The start and the doorstep are off limits to geese. */
  safe(point: Point) {
    return (
      this.distance(point, this.start) < 80 * this.unit ||
      this.distance(point, this.door) < 62 * this.unit
    );
  }

  private moveStudent(dt: number) {
    const student = this.student;
    if (student.state === 'inside') {
      student.timer -= dt;
      if (student.timer > 0) return;
      Object.assign(student, this.start, { state: 'free', facing: 1 });
      return;
    }
    if (!student.goal) return;
    const speed = student.state === 'fleeing' ? FLEE : WALK;
    const arrived = this.step(student, student.goal, speed * dt);
    if (student.state === 'free') this.goRoundPond(student, student.goal);
    student.stride += dt * (student.state === 'fleeing' ? 24 : 11);
    if (student.state === 'free' && this.distance(student, this.door) < 14 * this.unit) {
      this.arriveInClass();
    } else if (arrived) {
      student.goal = undefined;
      student.state = 'free';
    }
  }

  private arriveInClass() {
    this.wins++;
    Object.assign(this.student, { state: 'inside', timer: 1.4, goal: undefined });
    const times = TIMES[this.wins - 1] ?? `${this.wins} times`;
    this.message = `You made it to class ${times}.`;
    if (this.geese.length < MOST_GEESE) {
      this.addGoose();
      this.message += ' Another goose heard about it.';
    }
    for (const goose of this.geese) if (goose.mood === 'angry') this.calm(goose);
  }

  private moveGoose(goose: Goose, dt: number, still: boolean) {
    goose.honking = Math.max(0, goose.honking - dt);
    goose.patience = Math.max(0, goose.patience - dt);
    goose.moving = false;
    const student = this.student;
    const reachable = student.state === 'free' && !this.safe(student);
    const near = this.distance(goose, student);

    if (goose.mood === 'calm' && reachable && !goose.patience && near < NOTICE * this.unit) {
      goose.mood = 'angry';
      goose.patience = TEMPER;
      this.message = 'A goose has noticed you.';
      this.honk(goose);
    }
    if (goose.mood === 'angry') {
      if (!reachable || !goose.patience) return this.calm(goose);
      if (near < CATCH * this.unit) return this.catchStudent(goose);
      if (goose.patience > CHARGE) {
        goose.facing = student.x > goose.x ? 1 : -1;
        return;
      }
      goose.moving = true;
      goose.stride += dt * 16;
      this.step(goose, student, CHASE * dt);
      return;
    }
    if (goose.mood === 'calm' && still) return;
    const speed = goose.mood === 'eating' ? CHASE : STROLL;
    if (this.step(goose, goose.goal, speed * dt)) {
      if (goose.mood === 'calm' && this.random() < dt * 0.5) goose.goal = this.somewhere();
      return;
    }
    goose.moving = true;
    goose.stride += dt * (goose.mood === 'eating' ? 16 : 6);
  }

  private catchStudent(goose: Goose) {
    this.honk(goose);
    this.calm(goose);
    Object.assign(this.student, { state: 'fleeing', goal: { ...this.start } });
    this.message = 'The goose won. Back to the start.';
  }

  private calm(goose: Goose) {
    goose.mood = 'calm';
    goose.patience = 1.8;
    goose.goal = this.somewhere();
  }

  private addGoose() {
    const spot = this.somewhere();
    this.geese.push({
      ...spot,
      goal: this.somewhere(),
      mood: 'calm',
      patience: 0,
      honking: 0,
      facing: this.random() < 0.5 ? 1 : -1,
      stride: this.random() * 6,
      moving: false,
    });
  }

  private somewhere(): Point {
    const ground = this.height - this.horizon;
    for (let tries = 0; ; tries++) {
      const point = {
        x: this.width * (0.1 + 0.8 * this.random()),
        y: this.horizon + ground * (0.16 + 0.78 * this.random()),
      };
      const clear = this.distance(point, this.start) > 170 * this.unit && !this.safe(point);
      if (clear || tries > 30) return point;
    }
  }

  /** Walks towards a goal, slower up and down than side to side. Returns true on arrival. */
  private step(who: Point & { facing: 1 | -1 }, goal: Point, pace: number): boolean {
    const left = this.distance(who, goal);
    const reach = pace * this.unit;
    if (left <= reach) {
      who.x = goal.x;
      who.y = goal.y;
      return true;
    }
    if (Math.abs(goal.x - who.x) > 3) who.facing = goal.x > who.x ? 1 : -1;
    who.x += ((goal.x - who.x) * reach) / left;
    who.y += ((goal.y - who.y) * reach) / left;
    return false;
  }

  private goRoundPond(student: Student, goal: Point) {
    const margin = 8 * this.unit;
    if (!this.inPond(student, margin)) return;
    const rx = this.pond.rx + margin;
    const ry = this.pond.ry + margin;
    let angle = Math.atan2((student.y - this.pond.y) / ry, (student.x - this.pond.x) / rx);
    const towards = Math.atan2((goal.y - this.pond.y) / ry, (goal.x - this.pond.x) / rx);
    const turn = Math.atan2(Math.sin(towards - angle), Math.cos(towards - angle));
    angle += Math.sign(turn) * Math.min(Math.abs(turn), 0.02);
    student.x = this.pond.x + Math.cos(angle) * rx;
    student.y = this.pond.y + Math.sin(angle) * ry;
    if (this.inPond(goal, margin) && Math.abs(turn) < 0.03) student.goal = undefined;
  }

  private distance(a: Point, b: Point) {
    return Math.hypot(a.x - b.x, (a.y - b.y) * 1.6);
  }
}
