export const CAPACITY = 8;
const NOTICE_AFTER = 1.4;
const RESTART_TAKES = 7;
const PLACE_EVERY = 0.16;

export interface Machine {
  rack: number;
  slot: number;
  state: 'up' | 'silent' | 'restarting';
  timer: number;
}

export type FleetEvent = 'broke' | 'placed' | 'recovered';

export interface Job {
  size: number;
  /** Undefined while the job waits for a machine. */
  machine: number | undefined;
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/**
 * Racks of machines running jobs of different sizes. When a machine goes silent, its jobs
 * stall until the failure is noticed, then restart on whichever machines have room.
 */
export class Fleet {
  readonly machines: Machine[];
  readonly jobs: Job[] = [];
  private nextPlacement = 0;
  private wasSettled = true;

  constructor(
    readonly racks: number,
    readonly slots: number,
    private readonly onEvent: (event: FleetEvent, size: number) => void = () => {},
  ) {
    this.machines = Array.from({ length: racks * slots }, (_, i) => ({
      rack: Math.floor(i / slots),
      slot: i % slots,
      state: 'up',
      timer: 0,
    }));
    const mixes = [[3, 2], [2, 2, 1], [4], [1, 3, 1], [2, 4], [3, 1], [1, 2, 3]];
    this.machines.forEach((_, i) => {
      for (const size of mixes[(i * 5) % mixes.length]!) this.jobs.push({ size, machine: i });
    });
  }

  get waiting() {
    return this.jobs.filter((job) => job.machine === undefined);
  }

  get settled() {
    return this.waiting.length === 0 && this.machines.every(({ state }) => state === 'up');
  }

  get status(): string {
    const silent = this.machines.filter(({ state }) => state === 'silent');
    const down = this.machines.filter(({ state }) => state !== 'up').length;
    const waiting = this.waiting;
    if (silent.length === 1) {
      const { rack, slot } = silent[0]!;
      return `Rack ${rack + 1}, machine ${slot + 1} stopped responding`;
    }
    if (silent.length) return `${silent.length} machines stopped responding`;
    if (waiting.some((job) => this.roomiest(job.size) !== undefined))
      return `Restarting ${count(waiting.length, 'job')} on other machines`;
    if (down === this.machines.length)
      return `Every machine is down, ${count(waiting.length, 'job')} waiting`;
    if (waiting.length) return `Fleet is full, ${count(waiting.length, 'job')} waiting for room`;
    if (down) return 'Every job is running again';
    return `All ${this.machines.length} machines working`;
  }

  used(i: number) {
    return this.jobs.reduce((sum, job) => sum + (job.machine === i ? job.size : 0), 0);
  }

  break(i: number): boolean {
    const machine = this.machines[i];
    if (machine?.state !== 'up') return false;
    machine.state = 'silent';
    machine.timer = NOTICE_AFTER;
    this.onEvent('broke', 0);
    return true;
  }

  breakRandom(random = Math.random) {
    return this.break(this.pickUp(random));
  }

  breakRack(random = Math.random) {
    const rack = this.machines[this.pickUp(random)]?.rack;
    this.machines.forEach((machine, i) => {
      if (machine.rack === rack) this.break(i);
    });
  }

  repairAll() {
    for (const machine of this.machines) machine.state = 'up';
  }

  advance(dt: number) {
    this.machines.forEach((machine, i) => {
      if (machine.state === 'up') return;
      machine.timer -= dt;
      if (machine.timer > 0) return;
      if (machine.state === 'restarting') {
        machine.state = 'up';
        return;
      }
      machine.state = 'restarting';
      machine.timer = RESTART_TAKES;
      for (const job of this.jobs) if (job.machine === i) job.machine = undefined;
    });
    this.nextPlacement = Math.max(0, this.nextPlacement - dt);
    if (this.nextPlacement === 0 && this.placeOne()) this.nextPlacement = PLACE_EVERY;
    if (this.settled && !this.wasSettled) this.onEvent('recovered', 0);
    this.wasSettled = this.settled;
  }

  private placeOne(): boolean {
    for (const job of this.waiting) {
      const machine = this.roomiest(job.size);
      if (machine === undefined) continue;
      job.machine = machine;
      this.onEvent('placed', job.size);
      return true;
    }
    return false;
  }

  private roomiest(size: number): number | undefined {
    let best: number | undefined;
    let least = CAPACITY - size + 1;
    this.machines.forEach(({ state }, i) => {
      if (state !== 'up') return;
      const used = this.used(i);
      if (used >= least) return;
      least = used;
      best = i;
    });
    return best;
  }

  private pickUp(random: () => number) {
    const up = this.machines.flatMap(({ state }, i) => (state === 'up' ? [i] : []));
    return up[Math.floor(random() * up.length)] ?? -1;
  }
}
