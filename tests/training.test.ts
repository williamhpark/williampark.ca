import { describe, expect, it } from 'vitest';
import { Training } from '../src/scripts/training';

const run = (training: Training, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) training.advance(0.05);
};

describe('Training', () => {
  it('stops every GPU when one breaks, then resumes from the last save', () => {
    const training = new Training(12);
    run(training, 4.8);
    expect(training.saved).toBeCloseTo(0.2, 1);
    expect(training.progress).toBeGreaterThan(training.saved);
    const reached = training.progress;
    expect(training.break(5)).toBe(true);
    expect(training.status).toBe('One GPU stopped, so the other 95 are waiting');
    run(training, 0.5);
    expect(training.progress).toBe(reached);
    run(training, 0.6);
    expect(training.isSwapping(0)).toBe(true);
    expect(training.isSwapping(1)).toBe(false);
    run(training, 1.05);
    expect(training.phase).toBe('training');
    expect(training.progress).toBeCloseTo(training.saved, 1);
  });

  it('loses less when progress was saved first', () => {
    const training = new Training(2);
    run(training, 2);
    training.save();
    run(training, 1);
    expect(training.saved).toBeGreaterThan(0.05);
  });

  it('says so when there was nothing to go back to', () => {
    const training = new Training(2);
    run(training, 1);
    training.break(0);
    run(training, 1.2);
    expect(training.status).toContain('Nothing was saved yet');
  });

  it('finishes, celebrates, and starts another model', () => {
    const training = new Training(2);
    const first = training.question;
    run(training, 20);
    expect(training.phase).toBe('done');
    expect(training.stage).toBe(5);
    run(training, 4);
    expect(training.phase).toBe('training');
    expect(training.progress).toBeLessThan(0.1);
    expect(training.question).not.toBe(first);
  });

  it('gives better answers as it learns, and forgets what was not saved', () => {
    const training = new Training(2);
    const nonsense = training.answer;
    run(training, 6.2);
    const learned = training.answer;
    expect(training.stage).toBe(2);
    expect(learned).not.toBe(nonsense);
    training.break(0);
    run(training, 2.2);
    expect(training.stage).toBe(1);
    expect(training.answer).not.toBe(learned);
  });

  it('ignores clicks that miss', () => {
    expect(new Training(2).break(-1)).toBe(false);
    expect(new Training(2).break(16)).toBe(false);
  });
});
