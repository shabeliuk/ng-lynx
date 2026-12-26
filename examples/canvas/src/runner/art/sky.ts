/** The evening sky, with a sun and drifting clouds, and the mountains in front of it. */
import {
  BackSide,
  BufferAttribute,
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';

import { seededRandom } from '../map.js';

/** Value noise over a 64 by 64 table. */
function valueNoise(seed: number): (x: number, y: number) => number {
  const random = seededRandom(seed);
  const table = new Float32Array(4096);
  for (let i = 0; i < table.length; i++) table[i] = random();
  const at = (x: number, y: number) => table[((y & 63) << 6) | (x & 63)]!;
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    let fx = x - x0;
    let fy = y - y0;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
}

/** Low and ahead to the left, so faces towards the runner catch it and shadows run long. */
export const SUN = new Vector3(-0.55, 0.3, -0.78).normalize();
export const HAZE = new Color(0xe9a878);

export function sky(): Mesh<SphereGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { time: { value: 0 }, sun: { value: SUN }, haze: { value: HAZE } },
    vertexShader: /* glsl */ `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 sun;
      uniform vec3 haze;
      varying vec3 direction;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      float fbm(vec2 p) {
        float sum = 0.0, weight = 0.5;
        for (int i = 0; i < 5; i++) { sum += weight * noise(p); p *= 2.03; weight *= 0.5; }
        return sum;
      }

      void main() {
        vec3 d = normalize(direction);
        float up = max(d.y, 0.0);
        vec3 color = mix(haze, vec3(0.45, 0.35, 0.55), smoothstep(0.0, 0.18, up));
        color = mix(color, vec3(0.07, 0.17, 0.42), smoothstep(0.12, 0.7, up));
        float facing = max(dot(d, sun), 0.0);
        color += vec3(1.0, 0.55, 0.22) * pow(facing, 8.0) * 0.55;
        color += vec3(1.0, 0.82, 0.55) * pow(facing, 90.0) * 0.9;
        color += vec3(8.0, 6.0, 3.5) * smoothstep(0.9993, 0.9997, facing);

        vec2 plane = d.xz / (up + 0.12);
        float cloud = smoothstep(0.48, 0.82, fbm(plane * 1.3 + vec2(time * 0.008, 0.0)));
        cloud *= smoothstep(0.02, 0.2, up);
        vec3 lit = mix(vec3(0.42, 0.27, 0.42), vec3(1.25, 0.72, 0.46), pow(facing, 2.0) * 0.7 + 0.3);
        color = mix(color, lit, cloud * 0.85);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(150, 48, 24), material);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

/**
 * A range of peaks across the horizon, open in the middle for the road. Painted by vertex: rock,
 * snow above a ragged line, forest at the foot, then washed towards the haze with distance.
 */
export function mountains(seed: number, z: number, height: number, washed: number): Mesh {
  const noise = valueNoise(seed);
  const geometry = new PlaneGeometry(320, 1, 220, 14);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const rock = new Color(0x5b4a55);
  const snow = new Color(0xfff0e6);
  const forest = new Color(0x26382f);
  const color = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const level = position.getY(i) + 0.5; // 0 at the foot, 1 at the crest
    const u = (x + 160) / 320;
    const ridge = 1 - Math.abs(noise(u * 9, 0.5) * 2 - 1);
    const detail = noise(u * 34, 3.5) * 0.22 + noise(u * 110, 9.5) * 0.08;
    const valley = Math.min(1, 0.18 + Math.abs(x) / 55);
    const crest = height * valley * (0.35 + ridge * 0.65 + detail);
    position.setY(i, level * crest - 2);
    position.setZ(i, (noise(u * 60, level * 9) - 0.5) * 9 * (1 - level) + (1 - level) * 10);

    const ragged = noise(u * 90, level * 14);
    color.copy(rock).multiplyScalar(0.75 + ragged * 0.6);
    if (level * crest > height * (0.46 + ragged * 0.22)) color.copy(snow).multiplyScalar(0.8 + ragged * 0.3);
    if (level < 0.22 + ragged * 0.2) color.copy(forest).multiplyScalar(0.7 + ragged * 0.8);
    color.lerp(HAZE, washed + (1 - level) * 0.18);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, fog: false }));
  mesh.position.z = z;
  return mesh;
}
