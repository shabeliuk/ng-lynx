import { ChangeDetectionStrategy, Component, type OnDestroy, signal } from '@angular/core';
import { lynxAssetUrl } from 'ng-lynx';
import { LynxCanvasComponent, type LynxCanvas } from 'ng-lynx-canvas';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  AnimationAction,
  AnimationMixer,
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { Stage } from '../stage.js';

const MOVES = ['Idle', 'Walking', 'Dance', 'Wave'] as const;
type Move = (typeof MOVES)[number];

/** A skinned, animated glTF model: RobotExpressive by Tomás Laulhé, CC0. */
@Component({
  selector: 'app-robot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxCanvasComponent],
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <lynx-canvas
        class="scene"
        (ready)="start($event)"
        (unavailable)="stage.status.set($event)"
        (touchstart)="stage.grab($event)"
        (touchmove)="stage.drag($event)"
        (touchend)="stage.release()"
      />
      <text class="demo-label">{{ stage.status() }}</text>
      <view class="demo-tabs">
        @for (name of moves; track name) {
          <view class="demo-tab" [class.demo-tab-on]="name === move()" (tap)="play(name)">
            <text class="demo-tab-label">{{ name }}</text>
          </view>
        }
      </view>
    </scroll-view>
  `,
})
export class RobotScreen implements OnDestroy {
  protected readonly stage = new Stage();
  protected readonly moves = MOVES;
  protected readonly move = signal<Move>('Idle');
  private readonly actions = new Map<string, AnimationAction>();
  private destroyed = false;

  protected start(canvas: LynxCanvas): void {
    this.load(canvas).catch((error: unknown) => {
      console.error('[canvas] the model did not load', error);
      this.stage.status.set(`The model did not load: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private async load(canvas: LynxCanvas): Promise<void> {
    const bytes = await fetch(lynxAssetUrl('/resources/RobotExpressive.glb')).then((r) => r.arrayBuffer());
    const gltf = await new GLTFLoader().parseAsync(bytes, '');
    if (this.destroyed) return;

    const scene = new Scene();
    scene.background = new Color(0x1f2233);
    scene.add(new HemisphereLight(0xffffff, 0x445066, 1.6));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const floor = new Mesh(new CircleGeometry(3.4, 48), new MeshStandardMaterial({ color: 0x3b4262 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const robot = gltf.scene;
    robot.traverse((part) => {
      part.castShadow = true;
    });
    scene.add(robot);

    const mixer = new AnimationMixer(robot);
    for (const clip of gltf.animations) this.actions.set(clip.name, mixer.clipAction(clip));
    this.actions.get(this.move())?.play();

    const camera = new PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 3.2, 11);
    camera.lookAt(0, 2, 0);

    this.stage.start(canvas, scene, camera, (seconds) => {
      mixer.update(seconds);
      robot.rotation.y = this.stage.angle;
    });
  }

  protected play(name: Move): void {
    if (name === this.move()) return;
    this.actions.get(this.move())?.fadeOut(0.3);
    this.actions.get(name)?.reset().fadeIn(0.3).play();
    this.move.set(name);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stage.destroy();
  }
}
