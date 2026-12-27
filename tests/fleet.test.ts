import { describe, expect, it } from 'vitest';
import { CAPACITY, Fleet } from '../src/scripts/fleet';

const run = (fleet: Fleet, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) {
    fleet.advance(0.05);
    fleet.machines.forEach((_, i) => expect(fleet.used(i)).toBeLessThanOrEqual(CAPACITY));
  }
};
const jobsOn = (fleet: Fleet, i: number) => fleet.jobs.filter((job) => job.machine === i);

describe('Fleet', () => {
  it('starts with every job running and room to spare', () => {
    const fleet = new Fleet(4, 12);
    run(fleet, 0.1);
    expect(fleet.settled).toBe(true);
    expect(fleet.status).toBe('All 48 machines working');
  });

  it('stalls jobs until the failure is noticed, then restarts them elsewhere', () => {
    const fleet = new Fleet(4, 12);
    const jobs = jobsOn(fleet, 5);
    expect(fleet.break(5)).toBe(true);
    expect(fleet.status).toBe('Rack 1, machine 6 stopped responding');
    run(fleet, 1);
    expect(jobsOn(fleet, 5)).toEqual(jobs);
    run(fleet, 2);
    expect(jobsOn(fleet, 5)).toHaveLength(0);
    expect(jobs.every((job) => job.machine !== undefined)).toBe(true);
    expect(fleet.status).toBe('Every job is running again');
    run(fleet, 8);
    expect(fleet.settled).toBe(true);
  });

  it('reports a break, each job landing, and one recovery', () => {
    const events: string[] = [];
    const fleet = new Fleet(4, 12, (event) => events.push(event));
    const moving = jobsOn(fleet, 5).length;
    fleet.break(5);
    run(fleet, 12);
    expect(events).toEqual(['broke', ...Array(moving).fill('placed'), 'recovered']);
  });

  it('survives losing a whole rack', () => {
    const fleet = new Fleet(4, 12);
    fleet.breakRack(() => 0);
    expect(fleet.status).toBe('12 machines stopped responding');
    run(fleet, 30);
    expect(fleet.settled).toBe(true);
  });

  it('makes jobs wait when nothing has room, and runs them once machines return', () => {
    const fleet = new Fleet(2, 6);
    fleet.machines.forEach((_, i) => i && fleet.break(i));
    run(fleet, 4);
    expect(fleet.waiting.length).toBeGreaterThan(0);
    expect(fleet.status).toMatch(/^Fleet is full, \d+ jobs waiting for room$/);
    run(fleet, 30);
    expect(fleet.settled).toBe(true);
  });

  it('says so when every machine is down', () => {
    const fleet = new Fleet(2, 6);
    fleet.machines.forEach((_, i) => fleet.break(i));
    run(fleet, 3);
    expect(fleet.status).toMatch(/^Every machine is down, \d+ jobs waiting$/);
  });

  it('ignores clicks that miss and machines already down', () => {
    const fleet = new Fleet(1, 3);
    expect(fleet.break(-1)).toBe(false);
    fleet.break(0);
    expect(fleet.break(0)).toBe(false);
  });
});
