import { ChangeDetectionStrategy, Component, type OnDestroy } from '@angular/core';
import { lynxAssetUrl } from 'ng-lynx';
import { LynxCanvasComponent, type LynxCanvas } from 'ng-lynx-canvas';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Texture,
  TorusKnotGeometry,
} from 'three';

import { Stage } from '../stage.js';

const CUBES = 240;

/** A textured knot inside a ring of instanced cubes: a picture for a texture, and one draw call for many. */
@Component({
  selector: 'app-shapes',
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
      <text class="demo-label">A knot with a picture on it, and ${CUBES} cubes drawn in one call.</text>
    </scroll-view>
  `,
})
export class ShapesScreen implements OnDestroy {
  protected readonly stage = new Stage();
  private destroyed = false;

  protected start(canvas: LynxCanvas): void {
    this.load(canvas).catch((error: unknown) => {
      console.error('[canvas] the picture did not load', error);
      this.stage.status.set(`The picture did not load: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private async load(canvas: LynxCanvas): Promise<void> {
    const bytes = await fetch(lynxAssetUrl('/resources/tiles.png')).then((r) => r.arrayBuffer());
    if (this.destroyed || !canvas.getContext('webgl2')) return;

    // There's no <img> here: the canvas decodes the picture, and three.js takes it as a texture's image.
    const tiles = new Texture(canvas.decodeImage(bytes) as unknown as HTMLImageElement);
    tiles.colorSpace = SRGBColorSpace;
    tiles.needsUpdate = true;

    const scene = new Scene();
    scene.background = new Color(0x1f2233);
    scene.add(new HemisphereLight(0xffffff, 0x445066, 1.6));
    const sun = new DirectionalLight(0xffffff, 2);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    const knot = new Mesh(
      new TorusKnotGeometry(1, 0.34, 120, 20),
      new MeshStandardMaterial({ map: tiles, roughness: 0.4 }),
    );
    scene.add(knot);

    const cubes = new InstancedMesh(new BoxGeometry(0.16, 0.16, 0.16), new MeshStandardMaterial(), CUBES);
    const color = new Color();
    for (let i = 0; i < CUBES; i++) cubes.setColorAt(i, color.setHSL(i / CUBES, 0.7, 0.6));
    scene.add(cubes);

    const camera = new PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 1.6, 6.5);
    camera.lookAt(0, 0, 0);

    const one = new Object3D();
    let time = 0;
    this.stage.start(canvas, scene, camera, (seconds) => {
      time += seconds;
      knot.rotation.set(time * 0.4, time * 0.6 + this.stage.angle, 0);
      for (let i = 0; i < CUBES; i++) {
        const around = (i / CUBES) * Math.PI * 2 + time * 0.3 + this.stage.angle;
        one.position.set(Math.cos(around) * 2.4, Math.sin(around * 6 + time * 2) * 0.35, Math.sin(around) * 2.4);
        one.rotation.set(time + i, around, 0);
        one.updateMatrix();
        cubes.setMatrixAt(i, one.matrix);
      }
      cubes.instanceMatrix.needsUpdate = true;
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stage.destroy();
  }
}
