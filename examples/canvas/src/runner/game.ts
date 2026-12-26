import { AnimationAction, AnimationMixer, LoopOnce, type Object3D, type AnimationClip } from 'three';

import { LANES } from './map.js';
import { laneX, ROW_LENGTH, World } from './world.js';

/** Shorter than the time between two barriers at the top speed, so each can be jumped. */
const JUMP_SECONDS = 0.42;
const JUMP_HEIGHT = 1.5;
const START_SPEED = 9;
const TOP_SPEED = 17;
/** The longest step the rules take, so a slow frame plays out the same as several fast ones. */
const STEP = 1 / 60;

/** The rules: where the runner is, what it hits, and how it moves. No Angular and no canvas. */
export class Game {
  lane = 1;
  metres = 0;
  coins = 0;
  crashed = false;
  private speed = START_SPEED;
  private jumping = 0; // seconds left
  /** Told where a coin was taken, for the sparks. */
  onCoin: (x: number, y: number) => void = () => {};
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private playing = 'Running';

  constructor(
    readonly world: World,
    private readonly runner: Object3D,
    clips: AnimationClip[],
  ) {
    this.mixer = new AnimationMixer(runner);
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
    for (const name of ['Jump', 'Death']) {
      const action = this.actions.get(name)!;
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    this.actions.get('Running')!.play();
    runner.position.set(laneX(this.lane), 0, 0);
  }

  left(): void {
    if (!this.crashed) this.lane = Math.max(0, this.lane - 1);
  }

  right(): void {
    if (!this.crashed) this.lane = Math.min(LANES - 1, this.lane + 1);
  }

  jump(): void {
    if (this.crashed || this.jumping > 0) return;
    this.jumping = JUMP_SECONDS;
    this.animation('Jump');
  }

  /** `steered` follows the way through, so a run can be watched and measured hands off. */
  update(seconds: number, steered: boolean): void {
    this.mixer.update(seconds);
    this.world.animate(seconds);
    for (let left = seconds; left > 0 && !this.crashed; left -= STEP) {
      if (steered) this.autopilot();
      this.move(Math.min(STEP, left));
    }
  }

  dispose(): void {
    this.mixer.stopAllAction(); // the model goes back to its own pose for the next run
  }

  private autopilot(): void {
    const next = this.world.obstacle();
    if (!next) return;
    if (next.row.safe < this.lane) this.left();
    else if (next.row.safe > this.lane) this.right();
    const ahead = next.distance > 0 && next.distance < this.speed * 0.2; // not one it just cleared
    if (ahead && next.row.cells[this.lane] === 'low') this.jump();
  }

  /** Off the ground, so no dust. */
  get airborne(): boolean {
    return this.jumping > 0;
  }

  get pace(): number {
    return this.speed;
  }

  private move(seconds: number): void {
    this.speed = Math.min(TOP_SPEED, this.speed + seconds * 0.15);
    const step = this.speed * seconds;
    this.world.advance(step);
    this.metres += step;

    const x = laneX(this.lane);
    this.runner.position.x += (x - this.runner.position.x) * Math.min(1, seconds * 14);
    if (this.jumping > 0) {
      this.jumping = Math.max(0, this.jumping - seconds);
      const t = 1 - this.jumping / JUMP_SECONDS;
      this.runner.position.y = 4 * t * (1 - t) * JUMP_HEIGHT;
      if (this.jumping === 0) this.animation('Running');
    }
    this.collide(step);
  }

  private collide(step: number): void {
    // As deep as a step, so a slow frame can't pass through a wall.
    const here = this.world.rowNear(0, Math.max(0.5, step / 2));
    if (!here) return;
    const cell = here.chunk.rows[here.row]!.cells[this.lane];
    if (cell === 'coin') {
      here.chunk.collect(here.row, this.lane);
      this.coins++;
      this.onCoin(this.runner.position.x, 0.9);
    } else if (cell === 'wall' || (cell === 'low' && this.runner.position.y < 0.7)) {
      this.crashed = true;
      this.runner.position.y = 0;
      this.animation('Death');
    }
  }

  private animation(name: string): void {
    this.actions.get(this.playing)?.fadeOut(0.1);
    this.actions.get(name)?.reset().fadeIn(0.1).play();
    this.playing = name;
  }
}
