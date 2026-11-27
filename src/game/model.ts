export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Cell {
  x: number;
  y: number;
}

export const COLS = 12;
export const ROWS = 16;
export const ROUND_SECONDS = 80;
export const STEP_MS = 200;
export const GRAIN_PER_TRAILER = 5;

const vectors: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const opposite: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export interface StepResult {
  harvested: boolean;
  grew: boolean;
  delivered: number;
  ended: boolean;
}

export class HarvestModel {
  head: Cell = { x: 5, y: 12 };
  body: Cell[] = [];
  direction: Direction = 'up';
  crops = new Set<number>();
  cargo = 0;
  score = 0;
  elapsed = 0;
  status: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
  reason: 'collision' | 'rain' | 'complete' | null = null;
  delivered = 0;
  harvested = 0;
  private turned = false;

  constructor() {
    this.reset();
  }

  get multiplier(): number {
    return this.body.length >= 4 ? 2 : 1;
  }

  get remaining(): number {
    return Math.max(0, ROUND_SECONDS - this.elapsed);
  }

  reset(): void {
    this.head = { x: 5, y: 12 };
    this.body = [];
    this.direction = 'up';
    this.crops = new Set<number>();
    for (let y = 0; y < ROWS - 2; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (x !== this.head.x || Math.abs(y - this.head.y) > 2) {
          this.crops.add(y * COLS + x);
        }
      }
    }
    this.cargo = 0;
    this.score = 0;
    this.elapsed = 0;
    this.status = 'ready';
    this.reason = null;
    this.delivered = 0;
    this.harvested = 0;
    this.turned = false;
  }

  start(): void {
    if (this.status === 'ready') this.status = 'playing';
  }

  pause(): void {
    if (this.status === 'playing') this.status = 'paused';
  }

  resume(): void {
    if (this.status === 'paused') this.status = 'playing';
  }

  setDirection(direction: Direction): void {
    if (this.status !== 'playing' || this.turned || direction === this.direction) return;
    if (direction === opposite[this.direction]) return;
    this.direction = direction;
    this.turned = true;
  }

  advance(seconds: number): void {
    if (this.status !== 'playing' || !Number.isFinite(seconds) || seconds <= 0) return;
    this.elapsed = Math.min(ROUND_SECONDS, this.elapsed + seconds);
    if (this.elapsed >= ROUND_SECONDS) {
      this.status = 'over';
      this.reason = 'rain';
    }
  }

  step(): StepResult {
    const result: StepResult = { harvested: false, grew: false, delivered: 0, ended: false };
    if (this.status !== 'playing') return result;

    this.turned = false;
    const vector = vectors[this.direction];
    const next = { x: this.head.x + vector.x, y: this.head.y + vector.y };
    const key = next.y * COLS + next.x;
    const harvest = this.crops.has(key);
    const grow = harvest && (this.cargo + 1) % GRAIN_PER_TRAILER === 0;
    const occupiedLength = this.body.length - (grow ? 0 : 1);
    const hitsBody = this.body.some((cell, index) =>
      index < occupiedLength && cell.x === next.x && cell.y === next.y,
    );

    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS || hitsBody) {
      this.status = 'over';
      this.reason = 'collision';
      result.ended = true;
      return result;
    }

    const length = this.body.length + (grow ? 1 : 0);
    this.body.unshift(this.head);
    this.body.length = length;
    this.head = next;

    if (harvest) {
      this.crops.delete(key);
      this.cargo += 1;
      this.harvested += 1;
      result.harvested = true;
      result.grew = grow;
    }

    if (next.y === ROWS - 1 && (next.x === 5 || next.x === 6) && this.cargo > 0) {
      result.delivered = this.cargo * 20 * this.multiplier;
      this.score += result.delivered;
      this.cargo = 0;
      this.body = [];
      this.delivered += 1;
      if (this.crops.size === 0) {
        this.status = 'over';
        this.reason = 'complete';
        result.ended = true;
      }
    }

    return result;
  }
}
