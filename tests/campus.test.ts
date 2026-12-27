import { describe, expect, it } from 'vitest';
import { Campus } from '../src/scripts/campus';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const make = (seed = 7, wins = 0, onHonk = () => {}) =>
  new Campus(900, 480, 1, onHonk, wins, seeded(seed));
const run = (campus: Campus, seconds: number, each = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    campus.advance(1 / 60);
    each();
  }
};

describe('Campus', () => {
  it('counts a trip to class and brings another goose', () => {
    const campus = make();
    campus.geese.length = 0;
    campus.walkTo(campus.door);
    run(campus, 14);
    expect(campus.wins).toBe(1);
    expect(campus.geese).toHaveLength(1);
    expect(campus.message).toContain('made it to class once');
    expect(campus.student).toMatchObject({ ...campus.start, state: 'free' });
  });

  it('sends the student back to the start when a goose catches them', () => {
    let honks = 0;
    const campus = make(7, 0, () => honks++);
    campus.geese.length = 1;
    Object.assign(campus.student, { x: 450, y: 400 });
    Object.assign(campus.geese[0]!, { x: 500, y: 400 });
    run(campus, 1.6);
    expect(honks).toBeGreaterThan(0);
    expect(campus.message).toContain('The goose won');
    run(campus, 3);
    expect(campus.student).toMatchObject({ ...campus.start, state: 'free' });
  });

  it('leaves a student waiting at the start alone', () => {
    const campus = make(3, 5);
    run(campus, 60);
    expect(campus.student).toMatchObject(campus.start);
    expect(campus.message).toBe('You’re late for class.');
  });

  it('distracts nearby geese with lunch, then they lose interest', () => {
    const campus = make();
    campus.geese.length = 1;
    Object.assign(campus.student, { x: 450, y: 400 });
    Object.assign(campus.geese[0]!, { x: 560, y: 400 });
    campus.dropSnack();
    run(campus, 3);
    expect(campus.geese[0]!.mood).toBe('eating');
    expect(campus.student.state).toBe('free');
    run(campus, 4);
    expect(campus.snack).toBeUndefined();
  });

  it('walks round the pond instead of through it', () => {
    const campus = make();
    campus.geese.length = 0;
    const { pond } = campus;
    Object.assign(campus.student, { x: pond.x - pond.rx - 60, y: pond.y });
    campus.walkTo({ x: pond.x + pond.rx + 60, y: pond.y + 1 });
    run(campus, 12, () => expect(campus.inPond(campus.student, -1)).toBe(false));
    expect(campus.student.x).toBeGreaterThan(pond.x + pond.rx);
  });

  it('keeps geese still when motion is reduced, unless the visitor starts something', () => {
    const campus = make();
    const before = campus.geese.map(({ x, y }) => [x, y]);
    expect(campus.advance(1, true)).toBe(false);
    expect(campus.geese.map(({ x, y }) => [x, y])).toEqual(before);
    campus.walkTo(campus.door);
    expect(campus.advance(0.1, true)).toBe(true);
  });
});
