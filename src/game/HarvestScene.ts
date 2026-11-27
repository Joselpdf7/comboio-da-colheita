import Phaser from 'phaser';
import { createArt, FIELD_X, FIELD_Y, TILE, WORLD_H, WORLD_W } from './art';
import { HarvestModel, COLS, ROWS, ROUND_SECONDS, STEP_MS, type Cell, type Direction } from './model';
import type { FarmAudio } from './audio';

export interface GameSnapshot {
  status: HarvestModel['status'];
  reason: HarvestModel['reason'];
  score: number;
  cargo: number;
  trailers: number;
  multiplier: number;
  remaining: number;
  delivered: number;
  harvested: number;
}

interface SceneCallbacks {
  change: (snapshot: GameSnapshot) => void;
  toast: (message: string) => void;
  ready: () => void;
}

const rotations: Record<Direction, number> = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
const world = (cell: Cell): { x: number; y: number } => ({ x: FIELD_X + cell.x * TILE + TILE / 2, y: FIELD_Y + cell.y * TILE + TILE / 2 });

export class HarvestScene extends Phaser.Scene {
  readonly model = new HarvestModel();
  private crops: Phaser.GameObjects.Image[] = [];
  private machine!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private trailers: Phaser.GameObjects.Image[] = [];
  private trailerShadows: Phaser.GameObjects.Image[] = [];
  private weather!: Phaser.GameObjects.Graphics;
  private gate!: Phaser.GameObjects.Graphics;
  private particles: Phaser.GameObjects.Image[] = [];
  private floatingLabels = new Set<Phaser.GameObjects.Text>();
  private previous: Cell[] = [];
  private accumulator = 0;
  private lastSecond = -1;
  private ended = false;
  private finger: { x: number; y: number } | null = null;
  private visualTime = 0;
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly audio: FarmAudio, private readonly callbacks: SceneCallbacks) {
    super('harvest');
  }

  create(): void {
    createArt(this);
    this.add.image(0, 0, 'world').setOrigin(0).setDisplaySize(WORLD_W, WORLD_H);
    for (let y = 0; y < ROWS - 2; y++) {
      for (let x = 0; x < COLS; x++) {
        const crop = this.add.image(FIELD_X + x * TILE, FIELD_Y + y * TILE, `crop-${(x * 3 + y * 7) % 6}`)
          .setOrigin(0).setDisplaySize(TILE, TILE);
        this.crops.push(crop);
      }
    }
    this.gate = this.add.graphics().setDepth(2);
    this.add.text(320, 747, 'ENTREGUE AQUI', { fontFamily: 'sans-serif', fontSize: '10px', fontStyle: 'bold', color: '#344b34', letterSpacing: 2 }).setOrigin(0.5).setDepth(2);
    for (let i = 0; i < 34; i++) {
      this.trailerShadows.push(this.add.image(0, 0, 'trailer').setTint(0x253320).setAlpha(0.18).setDisplaySize(36, 39).setDepth(3).setVisible(false));
      this.trailers.push(this.add.image(0, 0, 'trailer').setDisplaySize(36, 39).setDepth(5).setVisible(false));
    }
    this.shadow = this.add.image(0, 0, 'harvester').setDisplaySize(47, 57).setTint(0x253320).setAlpha(0.2).setDepth(4);
    this.machine = this.add.image(0, 0, 'harvester').setDisplaySize(47, 57).setDepth(6);
    for (let i = 0; i < 80; i++) {
      this.particles.push(this.add.image(0, 0, i < 40 ? 'grain' : 'dust').setVisible(false).setActive(false).setDepth(7));
    }
    this.weather = this.add.graphics().setDepth(8);
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const directions: Record<string, Direction> = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
      if (directions[key] && this.model.status === 'playing') {
        event.preventDefault();
        this.turn(directions[key]);
      }
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => { this.finger = { x: pointer.x, y: pointer.y }; });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.finger) return;
      const dx = pointer.x - this.finger.x;
      const dy = pointer.y - this.finger.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
      this.turn(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up');
      this.finger = { x: pointer.x, y: pointer.y };
    });
    this.input.on('pointerup', () => { this.finger = null; });
    this.input.on('gameout', () => { this.finger = null; });
    this.resetVisuals();
    this.publish();
    this.callbacks.ready();
  }

  startRound(): void {
    this.model.reset();
    this.resetVisuals();
    this.model.start();
    this.audio.play();
    this.callbacks.toast('Colha e volte ao silo. A chuva não espera!');
    this.publish();
  }

  turn(direction: Direction): void { this.model.setDirection(direction); }

  togglePause(): void {
    if (this.model.status === 'playing') {
      this.model.pause(); this.audio.pause();
    } else if (this.model.status === 'paused') {
      this.model.resume(); this.audio.play();
    }
    this.publish();
  }

  private resetVisuals(): void {
    this.tweens.killAll();
    this.floatingLabels.forEach((label) => label.destroy());
    this.floatingLabels.clear();
    this.accumulator = 0;
    this.lastSecond = -1;
    this.ended = false;
    this.previous = [{ ...this.model.head }];
    this.crops.forEach((crop, key) => crop.setVisible(this.model.crops.has(key)).setAlpha(1).setDisplaySize(TILE, TILE));
    this.trailers.forEach((trailer) => trailer.setVisible(false));
    this.trailerShadows.forEach((shadow) => shadow.setVisible(false));
    this.particles.forEach((particle) => particle.setVisible(false).setActive(false));
    const p = world(this.model.head);
    this.machine.setPosition(p.x, p.y).setRotation(0);
    this.shadow.setPosition(p.x + 5, p.y + 6).setRotation(0);
    this.weather.clear();
  }

  update(_time: number, delta: number): void {
    if (!this.machine) return;
    this.visualTime += delta;
    if (this.model.status === 'playing') {
      this.model.advance(delta / 1000);
      this.accumulator += Math.min(delta, 100);
      while (this.accumulator >= STEP_MS && this.model.status === 'playing') {
        this.accumulator -= STEP_MS;
        this.tick();
      }
      this.positionMachines(this.accumulator / STEP_MS);
      if (Math.ceil(this.model.remaining) !== this.lastSecond) {
        this.lastSecond = Math.ceil(this.model.remaining);
        this.publish();
      }
      if (this.model.reason !== null) this.finish();
    }
    this.drawWeather();
    this.drawGate();
  }

  private tick(): void {
    this.previous = [{ ...this.model.head }, ...this.model.body.map((cell) => ({ ...cell }))];
    const result = this.model.step();
    const p = world(this.model.head);
    if (result.harvested) {
      const crop = this.crops[this.model.head.y * COLS + this.model.head.x];
      crop.setVisible(false);
      this.burst(p.x, p.y, 'grain', 3);
      this.audio.harvest(result.grew);
    }
    if (!result.ended && !this.reducedMotion) this.burst(p.x, p.y, 'dust', 2);
    if (result.grew && this.model.body.length === 4) this.callbacks.toast('Carga valiosa! Sua entrega agora vale 2×.');
    if (result.delivered > 0) {
      this.audio.delivery();
      this.burst(320, 720, 'grain', 30);
      this.callbacks.toast(`+${result.delivered.toLocaleString('pt-BR')} sacas no silo. Boa colheita!`);
      const label = this.add.text(320, 685, `+${result.delivered}`, { fontFamily: 'Georgia, serif', fontSize: '34px', fontStyle: 'bold', color: '#fff4cc', stroke: '#3e5939', strokeThickness: 5 }).setOrigin(0.5).setDepth(10);
      this.floatingLabels.add(label);
      this.tweens.add({ targets: label, y: 625, alpha: 0, duration: 1500, onComplete: () => { this.floatingLabels.delete(label); label.destroy(); } });
    }
    this.publish();
    if (result.ended) this.finish();
  }

  private positionMachines(fraction: number): void {
    const from = world(this.previous[0] ?? this.model.head);
    const to = world(this.model.head);
    this.machine.setPosition(Phaser.Math.Linear(from.x, to.x, fraction), Phaser.Math.Linear(from.y, to.y, fraction));
    const angle = Phaser.Math.Angle.RotateTo(this.machine.rotation, rotations[this.model.direction], 0.3);
    this.machine.setRotation(angle);
    this.shadow.setPosition(this.machine.x + 5, this.machine.y + 6).setRotation(angle);
    this.trailers.forEach((trailer, i) => {
      const cell = this.model.body[i];
      trailer.setVisible(Boolean(cell));
      this.trailerShadows[i].setVisible(Boolean(cell));
      if (!cell) return;
      const previousCell = this.previous[i + 1] ?? this.previous[i] ?? cell;
      const start = world(previousCell);
      const end = world(cell);
      const x = Phaser.Math.Linear(start.x, end.x, fraction);
      const y = Phaser.Math.Linear(start.y, end.y, fraction);
      const ahead = i === 0 ? this.model.head : this.model.body[i - 1];
      const rotation = Math.atan2(ahead.x - cell.x, -(ahead.y - cell.y));
      if (!trailer.active) trailer.setRotation(rotation);
      trailer.setPosition(x, y).setRotation(Phaser.Math.Angle.RotateTo(trailer.rotation, rotation, 0.35));
      this.trailerShadows[i].setPosition(x + 5, y + 6).setRotation(trailer.rotation);
    });
  }

  private burst(x: number, y: number, kind: 'grain' | 'dust', count: number): void {
    if (this.reducedMotion) return;
    let emitted = 0;
    for (const particle of this.particles) {
      if (particle.active || particle.texture.key !== kind) continue;
      particle.setPosition(x, y).setVisible(true).setActive(true).setAlpha(kind === 'dust' ? 0.35 : 0.9).setScale(kind === 'dust' ? 0.6 : 0.4);
      this.tweens.add({ targets: particle, x: x + Phaser.Math.Between(-25, 25), y: y + Phaser.Math.Between(-30, 20), alpha: 0, scale: kind === 'dust' ? 1.8 : 0.15, duration: kind === 'dust' ? 900 : 600, onComplete: () => particle.setVisible(false).setActive(false) });
      if (++emitted >= count) break;
    }
  }

  private drawGate(): void {
    this.gate.clear();
    if (this.model.cargo === 0) return;
    const alpha = this.reducedMotion ? 0.4 : 0.28 + Math.sin(this.visualTime / 260) * 0.13;
    this.gate.fillStyle(0xf8e09b, alpha).fillRoundedRect(281, 693, 78, 38, 4);
    this.gate.lineStyle(2, 0xffedb0, 0.9).strokeRoundedRect(281, 693, 78, 38, 4);
  }

  private drawWeather(): void {
    this.weather.clear();
    const progress = this.model.elapsed / ROUND_SECONDS;
    if (progress < 0.015) return;
    const bottom = FIELD_Y + progress * TILE * ROWS;
    this.weather.fillStyle(0x365563, 0.10 + progress * 0.08).fillRect(FIELD_X, FIELD_Y, 480, bottom - FIELD_Y);
    for (let i = 0; i < 5; i++) {
      this.weather.fillStyle(0x6a8290, 0.025).fillRect(FIELD_X, bottom - 12 + i * 4, 480, 20 - i * 3);
    }
    this.weather.lineStyle(1, 0xdce9dc, 0.33);
    const height = bottom - FIELD_Y;
    const time = this.model.status === 'playing' ? this.visualTime : this.model.elapsed * 1000;
    for (let i = 0; i < 55 * progress; i++) {
      const x = FIELD_X + ((i * 83 + 17) % 480);
      const y = FIELD_Y + ((i * 137 + time * 0.2) % Math.max(height, 1));
      this.weather.lineBetween(x, y, x - 3, Math.min(bottom, y + 9));
    }
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.audio.end();
    if (this.model.reason === 'collision' && !this.reducedMotion) this.cameras.main.shake(150, 0.003);
    this.publish();
  }

  private publish(): void {
    const m = this.model;
    this.callbacks.change({ status: m.status, reason: m.reason, score: m.score, cargo: m.cargo, trailers: m.body.length, multiplier: m.multiplier, remaining: m.remaining, delivered: m.delivered, harvested: m.harvested });
  }
}
