/**
 * The things along the road, built from shapes and merged by material, so each kind stays one
 * instanced draw call however much detail it has.
 */
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { seededRandom } from '../map.js';
import type { Textures } from './textures.js';

/** A kind of thing: one geometry and one material. */
export interface Part {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  shadow?: boolean;
}

/** Gives every vertex a color, darker low down, which reads as shade gathering there. */
function painted(geometry: BufferGeometry, hex: number, from = 1, to = 1): BufferGeometry {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  source.computeBoundingBox();
  const { min, max } = source.boundingBox!;
  const position = source.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new Color();
  for (let i = 0; i < position.count; i++) {
    const t = (position.getY(i) - min.y) / Math.max(1e-3, max.y - min.y);
    color.setHex(hex).multiplyScalar(from + (to - from) * t).toArray(colors, i * 3);
  }
  source.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return source;
}

/** Pushes vertices in and out, the same way for the ones that share a place, so no seams open. */
function roughen(geometry: BufferGeometry, amount: number, seed: number): BufferGeometry {
  const position = geometry.getAttribute('position');
  const random = seededRandom(seed);
  const moved = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let scale = moved.get(key);
    if (scale === undefined) moved.set(key, (scale = 1 + (random() - 0.5) * amount));
    position.setXYZ(i, x * scale, y * (1 + (scale - 1) * 0.4), z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const merged = (parts: BufferGeometry[]): BufferGeometry => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
const vertexColored = (options: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}) =>
  new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...options });

function pine(): BufferGeometry {
  const parts = [painted(new CylinderGeometry(0.09, 0.17, 1.2, 8).translate(0, 0.6, 0), 0x5a3d2b, 0.6, 1.1)];
  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    const tier = new ConeGeometry(1.05 * (1 - t * 0.78), 0.95 - t * 0.3, 11, 1, true);
    roughen(tier, 0.34, 20 + i);
    tier.rotateY(i * 1.7);
    tier.translate(0, 1 + i * 0.42, 0);
    parts.push(painted(tier, 0x2f6b3f, 0.45, 1.05 + t * 0.35));
  }
  return merged(parts);
}

function broadleaf(): BufferGeometry {
  const parts = [painted(new CylinderGeometry(0.11, 0.2, 1.5, 8).translate(0, 0.75, 0), 0x6a4a34, 0.6, 1.1)];
  const crowns: [number, number, number, number][] = [[0, 2.1, 0, 0.85], [0.6, 1.8, 0.2, 0.55], [-0.55, 1.9, -0.2, 0.6], [0.1, 2.7, -0.1, 0.55]];
  crowns.forEach(([x, y, z, r], i) => {
    const crown = roughen(new IcosahedronGeometry(r, 1), 0.34, 40 + i);
    parts.push(painted(crown.translate(x, y, z), 0xb8702c, 0.45, 1.3));
  });
  return merged(parts);
}

function rock(): BufferGeometry {
  return painted(roughen(new IcosahedronGeometry(0.6, 1), 0.6, 61).scale(1, 0.65, 1), 0x8a7d74, 0.45, 1.15);
}

/** A tuft of blades, each a thin bent triangle. */
function grass(): BufferGeometry {
  const random = seededRandom(71);
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const blade = new PlaneGeometry(0.06, 0.45, 1, 2);
    const position = blade.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      const t = position.getY(v) / 0.45 + 0.5;
      position.setX(v, position.getX(v) * (1 - t * 0.9));
      position.setZ(v, t * t * 0.16);
    }
    blade.translate(0, 0.22, 0).scale(1, 0.6 + random() * 0.8, 1);
    blade.rotateY(random() * Math.PI * 2).translate((random() - 0.5) * 0.35, 0, (random() - 0.5) * 0.35);
    blade.computeVertexNormals();
    blades.push(painted(blade, 0x93a23c, 0.35, 1.35));
  }
  return merged(blades);
}

/** A steel guard rail, a stretch long, running along -z. */
function rail(length: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const y of [0.52, 0.66]) parts.push(new BoxGeometry(0.05, 0.09, length).translate(0, y, -length / 2));
  for (let z = 1; z < length; z += 2.5) parts.push(new BoxGeometry(0.09, 0.72, 0.09).translate(0.06, 0.36, -z));
  return merged(parts);
}

/** A street lamp whose arm reaches towards +x. */
function lamp(): BufferGeometry {
  return merged([
    new CylinderGeometry(0.06, 0.1, 4.4, 10).translate(0, 2.2, 0),
    new CylinderGeometry(0.16, 0.2, 0.3, 10).translate(0, 0.15, 0),
    new BoxGeometry(1.3, 0.07, 0.07).translate(0.6, 4.38, 0),
    new BoxGeometry(0.5, 0.14, 0.26).translate(1.3, 4.36, 0),
  ]);
}

/** The frame, corner castings, locking bars and handles of a container's near end. */
function containerTrim(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const x of [-0.8, 0.8]) {
    parts.push(new BoxGeometry(0.09, 2.24, 0.09).translate(x, 1.12, 0.42));
    parts.push(new BoxGeometry(0.09, 2.24, 0.09).translate(x, 1.12, -0.42));
    parts.push(new BoxGeometry(0.09, 0.09, 0.93).translate(x, 2.22, 0));
    for (const y of [0.08, 2.18]) parts.push(new BoxGeometry(0.17, 0.16, 0.14).translate(x, y, 0.43));
  }
  for (const y of [0.05, 2.22]) parts.push(new BoxGeometry(1.69, 0.09, 0.09).translate(0, y, 0.42));
  for (const x of [-0.48, -0.18, 0.18, 0.48]) {
    parts.push(new CylinderGeometry(0.022, 0.022, 2.1, 8).translate(x, 1.12, 0.45));
    parts.push(new BoxGeometry(0.19, 0.04, 0.05).translate(x + 0.08, 0.95, 0.47));
  }
  parts.push(new BoxGeometry(0.02, 2.14, 0.03).translate(0, 1.12, 0.42));
  return merged(parts);
}

/** A barrier in the shape of the concrete ones: wide at the foot, narrow above, its picture across the face. */
function barrier(): BufferGeometry {
  const geometry = new BoxGeometry(1.55, 0.6, 0.46, 6, 4, 1);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) / 0.6 + 0.5;
    position.setZ(i, position.getZ(i) * (t < 0.26 ? 1.25 : 1 - t * 0.45));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A thick disc with a raised rim and a diamond in the middle. */
function coin(): BufferGeometry {
  return merged([
    new CylinderGeometry(0.3, 0.3, 0.07, 18).rotateX(Math.PI / 2),
    new TorusGeometry(0.29, 0.05, 6, 18),
    new BoxGeometry(0.17, 0.17, 0.12).rotateZ(Math.PI / 4),
  ]);
}

export interface Kinds {
  container: Part;
  trim: Part;
  barrier: Part;
  lampOnBarrier: Part;
  coin: Part;
  pine: Part;
  broadleaf: Part;
  rock: Part;
  grass: Part;
  post: Part;
  bulb: Part;
  rail: Part;
}

/** `wind` is shared with the grass shader: seconds, to sway by. */
export function kinds(textures: Textures, chunkLength: number, wind: { value: number }): Kinds {
  const steel = new MeshStandardMaterial({ color: 0x8d9299, metalness: 0.85, roughness: 0.38 });
  const grassMaterial = vertexColored({ side: DoubleSide, roughness: 1 });
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms['wind'] = wind;
    shader.vertexShader = `uniform float wind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float phase = wind * 2.2 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6;
      transformed.x += sin(phase) * 0.12 * position.y * position.y * 2.0;`,
    );
  };
  return {
    container: {
      geometry: new BoxGeometry(1.64, 2.2, 0.84).translate(0, 1.1, 0),
      material: new MeshStandardMaterial({ map: textures.container.map, normalMap: textures.container.normalMap, metalness: 0.15, roughness: 0.55 }),
      shadow: true,
    },
    trim: { geometry: containerTrim(), material: new MeshStandardMaterial({ color: 0x565b63, metalness: 0.8, roughness: 0.42 }) },
    barrier: {
      geometry: barrier().translate(0, 0.3, 0),
      material: new MeshStandardMaterial({ map: textures.hazard.map, normalMap: textures.hazard.normalMap, roughness: 0.82 }),
      shadow: true,
    },
    lampOnBarrier: {
      geometry: new SphereGeometry(0.08, 10, 8).translate(0, 0.66, 0),
      material: new MeshStandardMaterial({ color: 0xff7a18, emissive: 0xff5500, emissiveIntensity: 2.5 }),
    },
    coin: { geometry: coin(), material: new MeshStandardMaterial({ color: 0xffc843, metalness: 1, roughness: 0.22, emissive: 0x3d2200 }), shadow: true },
    pine: { geometry: pine(), material: vertexColored({ side: DoubleSide }), shadow: true },
    broadleaf: { geometry: broadleaf(), material: vertexColored({ flatShading: true }), shadow: true },
    rock: { geometry: rock(), material: vertexColored({ flatShading: true }), shadow: true },
    grass: { geometry: grass(), material: grassMaterial },
    post: { geometry: lamp(), material: steel, shadow: true },
    bulb: {
      geometry: new CircleGeometry(0.11, 16).rotateX(Math.PI / 2).translate(1.36, 4.28, 0),
      material: new MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 3, side: DoubleSide }),
    },
    rail: { geometry: rail(chunkLength), material: steel },
  };
}
