import { ChangeDetectionStrategy, Component, computed, type OnDestroy, signal } from '@angular/core';
import { lynxAssetUrl } from 'ng-lynx';
import { LynxCanvasComponent, type LynxCanvas } from 'ng-lynx-canvas';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  ACESFilmicToneMapping,
  type AnimationClip,
  DirectionalLight,
  Fog,
  HemisphereLight,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { Stage } from '../stage.js';
import { Particles } from './art/effects.js';
import { kinds } from './art/models.js';
import { HAZE, mountains, sky, SUN } from './art/sky.js';
import { paintTextures, type Textures } from './art/textures.js';
import { Game } from './game.js';
import { CHUNK_LENGTH, look, type Look, World } from './world.js';

/** How much there is to draw, and how finely. */
const QUALITY = [
  { name: 'Low', trees: 40, rocks: 10, grass: 60, shadows: 0, sharpness: 1.5 },
  { name: 'High', trees: 110, rocks: 28, grass: 320, shadows: 1024, sharpness: 2 },
  { name: 'Ultra', trees: 260, rocks: 60, grass: 900, shadows: 2048, sharpness: 3 },
] as const;
type Quality = (typeof QUALITY)[number]['name'];

const SWIPE = 24;

/** An endless runner on a generated road, with the frame rate on top of it. */
@Component({
  selector: 'app-runner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxCanvasComponent],
  template: `
    <view class="runner">
      <view class="runner-screen">
        <lynx-canvas
          class="runner-canvas"
          (ready)="start($event)"
          (resized)="stage.fit($event, camera)"
          (unavailable)="stage.status.set($event)"
          (touchstart)="grab($event)"
          (touchmove)="swipe($event)"
          (touchend)="lift()"
        />
        <view class="runner-hud">
          <text class="runner-fps">{{ rate() }}</text>
          <text class="runner-detail">{{ detail() }}</text>
          <text class="runner-detail">{{ score() }}</text>
        </view>
      </view>
      <view class="demo-tabs">
        <view class="demo-tab" (tap)="steer('left')"><text class="demo-tab-label">Left</text></view>
        <view class="demo-tab" (tap)="steer('jump')"><text class="demo-tab-label">Jump</text></view>
        <view class="demo-tab" (tap)="steer('right')"><text class="demo-tab-label">Right</text></view>
      </view>
      <view class="demo-tabs">
        <view class="demo-tab" [class.demo-tab-on]="auto()" (tap)="auto.set(!auto())">
          <text class="demo-tab-label">Autopilot</text>
        </view>
        @for (level of levels; track level.name) {
          <view class="demo-tab" [class.demo-tab-on]="level.name === quality()" (tap)="choose(level.name)">
            <text class="demo-tab-label">{{ level.name }}</text>
          </view>
        }
      </view>
    </view>
  `,
})
export class RunnerScreen implements OnDestroy {
  protected readonly stage = new Stage();
  protected readonly camera = new PerspectiveCamera(60, 1, 1, 400);
  protected readonly levels = QUALITY;
  protected readonly quality = signal<Quality>('High');
  protected readonly auto = signal(true);
  protected readonly score = signal('');

  protected readonly rate = computed(() => {
    const stats = this.stage.stats();
    return stats ? `${stats.fps} fps` : this.stage.status();
  });
  protected readonly detail = computed(() => {
    const stats = this.stage.stats();
    return stats
      ? `slowest ${stats.slowest} ms · JS ${stats.script.toFixed(1)} ms · ${stats.draws} draws · ${Math.round(stats.triangles / 1000)}k triangles`
      : '';
  });

  private readonly scene = new Scene();
  private readonly sun = new DirectionalLight(0xffc489, 3.4);
  private readonly wind = { value: 0 };
  private readonly dust = new Particles(60, '0.62, 0.50, 0.40', 130, false, 1.5);
  private readonly sparks = new Particles(48, '1.0, 0.78, 0.25', 110, true, 9);
  private look: Look | undefined;
  private textures: Textures | undefined;
  private canvas: LynxCanvas | undefined;
  private game: Game | undefined;
  private model: { runner: Object3D; clips: AnimationClip[] } | undefined;
  private from: { x: number; y: number } | null = null;
  private seed = 1;
  private crashedFor = 0;
  private destroyed = false;

  protected start(canvas: LynxCanvas): void {
    this.load(canvas).catch((error: unknown) => {
      console.error('[canvas] the runner did not load', error);
      this.stage.status.set(`The runner did not load: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private async load(canvas: LynxCanvas): Promise<void> {
    const bytes = await fetch(lynxAssetUrl('/resources/RobotExpressive.glb')).then((r) => r.arrayBuffer());
    const gltf = await new GLTFLoader().parseAsync(bytes, '');
    if (this.destroyed) return;

    const runner = gltf.scene;
    runner.scale.setScalar(0.35);
    runner.rotation.y = Math.PI; // the model faces the camera; it should face the road
    runner.traverse((part) => {
      part.castShadow = true;
      // Painted metal rather than plastic, so the sky shows in it.
      const material = (part as Mesh).material as MeshStandardMaterial | undefined;
      if (material) {
        material.metalness = 0.65;
        material.roughness = 0.32;
      }
    });
    this.model = { runner, clips: gltf.animations };

    const dome = sky();
    this.canvas = canvas;
    this.scene.fog = new Fog(HAZE, 40, 150);
    this.scene.add(new HemisphereLight(0x9db4ff, 0x8a6248, 1.3));
    // The sun is ahead, so what faces the runner gets a soft light of its own.
    const fill = new DirectionalLight(0xb8c8ff, 0.9);
    fill.position.set(0.35, 0.5, 1);
    this.scene.add(fill);
    this.sun.position.copy(SUN).multiplyScalar(40);
    this.sun.target.position.set(0, 0, -14);
    this.sun.position.add(this.sun.target.position);
    const view = this.sun.shadow.camera;
    view.left = view.bottom = -24;
    view.right = view.top = 24;
    view.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, runner, dome, mountains(5, -135, 52, 0.55), mountains(9, -118, 30, 0.32));
    this.scene.add(this.dust.points, this.sparks.points);

    this.camera.position.set(0, 4.1, 6.4);
    this.camera.lookAt(0, 1.4, -6);

    let shown = 0;
    let time = 0;
    this.stage.start(
      canvas,
      this.scene,
      this.camera,
      (seconds) => {
        const game = this.game!;
        game.update(seconds, this.auto());
        time += seconds;
        this.wind.value = time;
        dome.material.uniforms['time']!.value = time;

        const { x, y } = runner.position;
        if (!game.crashed && !game.airborne) this.dust.emit(x, 0.08, 0.3, 1.2, 1.2, game.pace * 0.35);
        this.dust.update(seconds);
        this.sparks.update(seconds);

        // The camera follows across, bobs with the steps and widens as the pace picks up.
        this.camera.position.x = x * 0.55;
        this.camera.position.y = 4.1 + y * 0.25 + (game.crashed || game.airborne ? 0 : Math.sin(time * 14) * 0.025);
        this.camera.fov = 58 + (game.pace - 9) * 0.9;
        this.camera.updateProjectionMatrix();

        // On autopilot a crash starts the next map by itself.
        this.crashedFor = game.crashed ? this.crashedFor + seconds : 0;
        if (this.auto() && this.crashedFor > 2) this.restart();

        // Text a few times a second is enough, and leaves the frames to the road.
        shown += seconds;
        if (shown > 0.25) {
          shown = 0;
          const run = `map ${this.seed - 1} · ${Math.round(game.metres)} m · ${game.coins} coins`;
          this.score.set(game.crashed ? `Crashed · ${run} · tap Jump to run again` : run);
        }
      },
      (renderer) => this.prepare(renderer, dome),
    );
  }

  /** The textures, a film-like tone, and the sky as what metal reflects. */
  private prepare(renderer: WebGLRenderer, dome: Mesh): void {
    this.textures = paintTextures(renderer);
    this.look = look(kinds(this.textures, CHUNK_LENGTH, this.wind), this.textures);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const generator = new PMREMGenerator(renderer);
    const surroundings = new Scene();
    surroundings.add(dome.clone());
    this.scene.environment = generator.fromScene(surroundings, 0, 1, 400).texture;
    this.scene.environmentIntensity = 1.1;
    generator.dispose();
    this.apply();
    this.restart();
  }

  /** The level's shadows and sharpness. */
  private apply(): void {
    const level = QUALITY.find((q) => q.name === this.quality())!;
    this.sun.castShadow = level.shadows > 0;
    if (level.shadows && this.sun.shadow.mapSize.x !== level.shadows) {
      this.sun.shadow.mapSize.set(level.shadows, level.shadows);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.stage.sharpness(this.canvas!, this.camera, level.sharpness);
  }

  /** A new map, from the next seed. */
  private restart(): void {
    const { runner, clips } = this.model!;
    const level = QUALITY.find((q) => q.name === this.quality())!;
    if (this.game) {
      this.scene.remove(this.game.world.group);
      this.game.dispose();
      this.game.world.dispose();
    }
    const world = new World(this.seed++, this.look!, level);
    this.scene.add(world.group);
    this.crashedFor = 0;
    this.game = new Game(world, runner, clips);
    this.game.onCoin = (x, y) => {
      for (let i = 0; i < 14; i++) this.sparks.emit(x, y, 0, 4, 4, 3);
    };
  }

  protected choose(name: Quality): void {
    this.quality.set(name);
    if (!this.game) return;
    this.apply();
    this.restart();
  }

  /** A button or a swipe: the player takes over. */
  protected steer(move: 'left' | 'right' | 'jump'): void {
    this.auto.set(false);
    if (this.game?.crashed) {
      if (move === 'jump') this.restart();
      return;
    }
    this.game?.[move]();
  }

  protected grab(event: unknown): void {
    this.from = point(event);
  }

  /** A swipe steers as soon as it's long enough, without waiting for the finger to lift. */
  protected swipe(event: unknown): void {
    const at = point(event);
    if (!at || !this.from) return;
    const dx = at.x - this.from.x;
    const dy = at.y - this.from.y;
    if (Math.abs(dx) < SWIPE && dy > -SWIPE) return;
    this.from = null;
    this.steer(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : 'jump');
  }

  /** A tap jumps. */
  protected lift(): void {
    if (this.from) this.steer('jump');
    this.from = null;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stage.destroy();
    this.game?.world.dispose();
    for (const painted of Object.values(this.textures ?? {})) painted.dispose();
  }
}

function point(event: unknown): { x: number; y: number } | null {
  const touch = (event as { touches?: { clientX: number; clientY: number }[] }).touches?.[0];
  return touch ? { x: touch.clientX, y: touch.clientY } : null;
}
