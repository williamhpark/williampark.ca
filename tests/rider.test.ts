import { expect, it } from 'vitest';
import { Rider } from '../src/scripts/rider';

const lines = [40, 80, 120, 400];

it('rides every string down to the snow, then starts again', () => {
  const landed: number[] = [];
  const rider = new Rider(lines, 400, (line) => landed.push(line));
  for (let i = 0; i < 1500 && landed.length < 5; i++) rider.advance(1 / 60);
  expect(landed).toEqual([1, 2, 3, 0, 1]);
});

it('jumps to the next string, and ignores a second jump in the air', () => {
  const rider = new Rider(lines, 2000);
  rider.advance(1);
  rider.jump();
  rider.jump();
  expect(rider.line).toBe(1);
  expect(rider.riding).toBe(false);
  for (let i = 0; i < 60; i++) rider.advance(1 / 60);
  expect(rider.riding).toBe(true);
  expect(rider.y).toBe(80);
});
