import { lessons, STAGES } from '../data/lessons';
import type { FleetEvent } from './fleet';

export const GPUS_PER_MACHINE = 8;
const TAKES = 18;
const SAVE_EVERY = 0.2;
const NOTICE_AFTER = 0.9;
const SWAP_TAKES = 1.2;
const SAVE_TAKES = 0.35;
const CELEBRATE = 4;

export type Phase = 'training' | 'saving' | 'waiting' | 'swapping' | 'done';

/**
 * An AI model learning on many GPUs that work in step. If one stops, they all wait while its
 * machine is swapped for a spare, then carry on from the last save.
 */
export class Training {
  phase: Phase = 'training';
  progress = 0;
  saved = 0;
  /** Broken GPUs, numbered across the whole fleet. */
  readonly broken = new Set<number>();
  private runs = 0;
  private timer = 0;

  constructor(
    readonly machines: number,
    private readonly onEvent: (event: FleetEvent, size: number) => void = () => {},
  ) {}

  get gpus() {
    return this.machines * GPUS_PER_MACHINE;
  }

  /** How much the AI has learned, from 0 to the last stage. */
  get stage() {
    return STAGES.filter((needed) => this.progress >= needed).length - 1;
  }

  get question() {
    return lessons[this.runs % lessons.length]!.question;
  }

  get answer() {
    return lessons[this.runs % lessons.length]!.answers[this.stage]!;
  }

  get status(): string {
    const percent = Math.floor(this.progress * 100);
    const saved = Math.floor(this.saved * 100);
    switch (this.phase) {
      case 'training':
        return `Teaching an AI model on ${this.gpus} GPUs, ${percent}% done`;
      case 'saving':
        return `Saving progress at ${percent}%`;
      case 'waiting':
        return this.broken.size === 1
          ? `One GPU stopped, so the other ${this.gpus - 1} are waiting`
          : `${this.broken.size} GPUs stopped, so the rest are waiting`;
      case 'swapping':
        return saved
          ? `Swapping in a spare, then going back to the last save at ${saved}%`
          : 'Swapping in a spare, then starting again. Nothing was saved yet';
      case 'done':
        return 'Fully trained. Up next, a new question';
    }
  }

  isSwapping(machine: number) {
    if (this.phase !== 'swapping') return false;
    return [...this.broken].some((gpu) => Math.floor(gpu / GPUS_PER_MACHINE) === machine);
  }

  break(gpu: number): boolean {
    if (gpu < 0 || gpu >= this.gpus || this.broken.has(gpu)) return false;
    if (this.phase === 'swapping' || this.phase === 'done') return false;
    this.broken.add(gpu);
    if (this.phase !== 'waiting') this.enter('waiting', NOTICE_AFTER);
    this.onEvent('broke', 0);
    return true;
  }

  breakRandom(random = Math.random) {
    return this.break(Math.floor(random() * this.gpus));
  }

  save() {
    if (this.phase === 'training') this.enter('saving', SAVE_TAKES);
  }

  advance(dt: number) {
    if (this.phase === 'training') {
      const before = this.progress;
      this.progress = Math.min(1, before + dt / TAKES);
      if (this.progress === 1) {
        this.enter('done', CELEBRATE);
        this.onEvent('recovered', 0);
      } else if (Math.floor(before / SAVE_EVERY) < Math.floor(this.progress / SAVE_EVERY)) {
        this.save();
      }
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.phase === 'waiting') return this.enter('swapping', SWAP_TAKES);
    if (this.phase === 'saving') {
      this.saved = this.progress;
      this.onEvent('placed', 1);
    }
    if (this.phase === 'swapping') {
      this.progress = this.saved;
      this.broken.clear();
      this.onEvent('recovered', 0);
    }
    if (this.phase === 'done') {
      this.progress = this.saved = 0;
      this.runs++;
    }
    this.phase = 'training';
  }

  private enter(phase: Phase, seconds: number) {
    this.phase = phase;
    this.timer = seconds;
  }
}
