import { describe, expect, it } from 'vitest';
import { COLS, HarvestModel, ROUND_SECONDS } from './model';

function playing(): HarvestModel {
  const model = new HarvestModel();
  model.start();
  return model;
}

describe('HarvestModel', () => {
  it('starts with a clear runway and moves only while playing', () => {
    const model = new HarvestModel();
    expect(model.crops.has(12 * COLS + 5)).toBe(false);
    expect(model.crops.has(11 * COLS + 5)).toBe(false);
    expect(model.crops.has(10 * COLS + 5)).toBe(false);
    model.step();
    expect(model.head).toEqual({ x: 5, y: 12 });
    model.start();
    model.step();
    expect(model.head).toEqual({ x: 5, y: 11 });
    expect(model.body).toEqual([]);
  });

  it('rejects reversal and multiple queued turns in one step', () => {
    const model = playing();
    model.setDirection('down');
    expect(model.direction).toBe('up');
    model.setDirection('left');
    model.setDirection('down');
    expect(model.direction).toBe('left');
    model.step();
    expect(model.head).toEqual({ x: 4, y: 12 });
    model.setDirection('down');
    expect(model.direction).toBe('down');
  });

  it('grows for each five harvested cells and follows the head', () => {
    const model = playing();
    model.head = { x: 0, y: 0 };
    model.direction = 'right';
    for (let i = 1; i < 5; i += 1) {
      expect(model.step().grew).toBe(false);
    }
    expect(model.step()).toMatchObject({ harvested: true, grew: true });
    expect(model.cargo).toBe(5);
    expect(model.harvested).toBe(5);
    expect(model.body).toEqual([{ x: 4, y: 0 }]);
    model.step();
    expect(model.body).toEqual([{ x: 5, y: 0 }]);
    expect(model.crops.has(5)).toBe(false);
  });

  it('banks partial cargo at the gate and does not count an empty delivery', () => {
    const model = playing();
    model.head = { x: 5, y: 14 };
    model.direction = 'down';
    model.cargo = 3;
    expect(model.step().delivered).toBe(60);
    expect(model.score).toBe(60);
    expect(model.cargo).toBe(0);
    expect(model.delivered).toBe(1);
    model.setDirection('right');
    expect(model.step().delivered).toBe(0);
    expect(model.delivered).toBe(1);
  });

  it('doubles the payout with four trailers before clearing them', () => {
    const model = playing();
    model.head = { x: 5, y: 14 };
    model.direction = 'down';
    model.cargo = 20;
    model.body = [
      { x: 5, y: 13 }, { x: 5, y: 12 }, { x: 5, y: 11 }, { x: 5, y: 10 },
    ];
    expect(model.multiplier).toBe(2);
    expect(model.step().delivered).toBe(800);
    expect(model.score).toBe(800);
    expect(model.body).toEqual([]);
    expect(model.multiplier).toBe(1);
  });

  it('allows moving onto the vacating tail', () => {
    const model = playing();
    model.head = { x: 2, y: 2 };
    model.direction = 'left';
    model.body = [{ x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
    model.crops.delete(2 * COLS + 1);
    expect(model.step().ended).toBe(false);
    expect(model.head).toEqual({ x: 1, y: 2 });
    expect(model.body).toEqual([{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 1, y: 3 }]);
  });

  it('blocks moving onto the tail when growth prevents it from vacating', () => {
    const model = playing();
    model.head = { x: 2, y: 2 };
    model.direction = 'left';
    model.body = [{ x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
    model.cargo = 4;
    expect(model.step()).toMatchObject({ ended: true, harvested: false });
    expect(model.reason).toBe('collision');
    expect(model.cargo).toBe(4);
    expect(model.crops.has(2 * COLS + 1)).toBe(true);
  });

  it('ends on a body collision without moving or harvesting', () => {
    const model = playing();
    model.head = { x: 2, y: 2 };
    model.direction = 'down';
    model.body = [{ x: 2, y: 3 }, { x: 1, y: 3 }];
    expect(model.step().ended).toBe(true);
    expect(model.status).toBe('over');
    expect(model.reason).toBe('collision');
    expect(model.head).toEqual({ x: 2, y: 2 });
    expect(model.harvested).toBe(0);
  });

  it('ends at the field border', () => {
    const model = playing();
    model.head = { x: 0, y: 0 };
    expect(model.step().ended).toBe(true);
    expect(model.reason).toBe('collision');
    model.advance(10);
    expect(model.elapsed).toBe(0);
  });

  it('pauses movement, turns, and the clock, then resumes', () => {
    const model = playing();
    model.advance(10);
    model.pause();
    model.advance(20);
    model.step();
    model.setDirection('right');
    expect(model.elapsed).toBe(10);
    expect(model.head).toEqual({ x: 5, y: 12 });
    expect(model.direction).toBe('up');
    model.resume();
    model.advance(1.5);
    model.step();
    expect(model.elapsed).toBe(11.5);
    expect(model.head.y).toBe(11);
  });

  it('ignores invalid time and ends at the round limit without changing crops', () => {
    const model = playing();
    const crops = new Set(model.crops);
    for (const seconds of [-1, Number.NaN, Number.POSITIVE_INFINITY]) model.advance(seconds);
    expect(model.elapsed).toBe(0);
    model.advance(ROUND_SECONDS + 30);
    expect(model.remaining).toBe(0);
    expect(model.elapsed).toBe(ROUND_SECONDS);
    expect(model.reason).toBe('rain');
    expect(model.status).toBe('over');
    expect(model.crops).toEqual(crops);
  });

  it('completes only when the final harvested cargo is delivered', () => {
    const model = playing();
    model.head = { x: 5, y: 13 };
    model.direction = 'down';
    model.crops = new Set([14 * COLS + 5]);
    expect(model.step().ended).toBe(false);
    expect(model.crops.size).toBe(0);
    expect(model.cargo).toBe(1);
    expect(model.status).toBe('playing');
    expect(model.step()).toMatchObject({ delivered: 20, ended: true });
    expect(model.reason).toBe('complete');
  });

  it('restores all state for a fresh round', () => {
    const model = playing();
    model.setDirection('left');
    model.step();
    model.setDirection('down');
    model.score = 100;
    model.delivered = 2;
    model.advance(ROUND_SECONDS);
    model.reset();
    const fresh = new HarvestModel();
    expect(model).toEqual(fresh);
    model.start();
    model.setDirection('right');
    expect(model.direction).toBe('right');
  });
});
