/** Dust at the runner's heels and sparks from a coin: one set of points each. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, NormalBlending, Points, ShaderMaterial } from 'three';

export class Particles {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly position: BufferAttribute;
  private readonly life: BufferAttribute;
  private readonly velocity: Float32Array;
  private next = 0;

  constructor(
    private readonly count: number,
    color: string,
    size: number,
    glow: boolean,
    private readonly gravity: number,
  ) {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(count * 3), 3);
    this.life = new BufferAttribute(new Float32Array(count), 1);
    this.velocity = new Float32Array(count * 3);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('life', this.life);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? AdditiveBlending : NormalBlending,
      vertexShader: /* glsl */ `
        attribute float life;
        varying float alive;
        void main() {
          alive = life;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = life > 0.0 ? ${size.toFixed(1)} * (1.6 - life * 0.6) / -view.z : 0.0;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying float alive;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (alive <= 0.0 || d > 0.5) discard;
          gl_FragColor = vec4(${color}, smoothstep(0.5, 0.1, d) * alive);
        }`,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
  }

  emit(x: number, y: number, z: number, spread: number, up: number, back: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.count;
    this.position.setXYZ(i, x, y, z);
    this.velocity.set([(Math.random() - 0.5) * spread, Math.random() * up, back + (Math.random() - 0.5) * spread], i * 3);
    this.life.setX(i, 1);
  }

  update(seconds: number): void {
    for (let i = 0; i < this.count; i++) {
      const life = this.life.getX(i);
      if (life <= 0) continue;
      this.life.setX(i, life - seconds * 2);
      this.velocity[i * 3 + 1]! -= this.gravity * seconds;
      this.position.setXYZ(
        i,
        this.position.getX(i) + this.velocity[i * 3]! * seconds,
        this.position.getY(i) + this.velocity[i * 3 + 1]! * seconds,
        this.position.getZ(i) + this.velocity[i * 3 + 2]! * seconds,
      );
    }
    this.position.needsUpdate = true;
    this.life.needsUpdate = true;
  }
}
