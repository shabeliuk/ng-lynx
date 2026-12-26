import { BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, type Texture } from 'three';

import type { Kinds, Part } from './art/models.js';
import type { Textures } from './art/textures.js';
import { LANES, mapGenerator, type Row, seededRandom } from './map.js';

export const LANE_WIDTH = 2;
export const ROW_LENGTH = 4;
/** How far behind the runner a row has to be to count as got past. */
const PASSED = 0.7;
const ROWS_PER_CHUNK = 10;
export const CHUNK_LENGTH = ROWS_PER_CHUNK * ROW_LENGTH;
const CHUNKS = 4;
const ROAD_WIDTH = LANES * LANE_WIDTH + 0.6;

export const laneX = (lane: number): number => (lane - (LANES - 1) / 2) * LANE_WIDTH;

/** How much there is along each stretch of road. */
export interface Density {
  trees: number;
  rocks: number;
  grass: number;
}

/** What every stretch of road shares. */
export interface Look {
  kinds: Kinds;
  road: { geometry: BoxGeometry; material: MeshStandardMaterial };
  land: { geometry: BoxGeometry; material: MeshStandardMaterial };
}

export function look(kinds: Kinds, textures: Textures): Look {
  const repeated = (texture: Texture, x: number, y: number) => {
    texture.repeat.set(x, y);
    return texture;
  };
  return {
    kinds,
    road: {
      // In pieces: the iOS simulator's software renderer tears holes in huge triangles that
      // reach behind the camera.
      geometry: new BoxGeometry(ROAD_WIDTH, 0.2, CHUNK_LENGTH, LANES, 1, ROWS_PER_CHUNK),
      material: new MeshStandardMaterial({
        map: repeated(textures.asphalt.map, 1, 4),
        normalMap: repeated(textures.asphalt.normalMap, 1, 4),
        roughness: 0.72,
        metalness: 0.05,
      }),
    },
    land: {
      geometry: new BoxGeometry(80, 0.1, CHUNK_LENGTH, 16, 1, ROWS_PER_CHUNK),
      material: new MeshStandardMaterial({
        map: repeated(textures.ground.map, 20, 10),
        normalMap: repeated(textures.ground.normalMap, 20, 10),
        roughness: 1,
      }),
    },
  };
}

const one = new Object3D();
const tint = new Color();
const HIDDEN = new Object3D();
HIDDEN.scale.set(0, 0, 0);
HIDDEN.updateMatrix();

const CARGO = [0xb6342c, 0x1f6f8b, 0xd08a1e, 0x3f7a45, 0x7a4a86];

/**
 * A stretch of map. It's filled once, when it comes round again far ahead, and after that only
 * its group and its coins move: a frame's work doesn't grow with what is on it.
 */
class Chunk {
  readonly group = new Group();
  rows: Row[] = [];
  private readonly container: InstancedMesh;
  private readonly trim: InstancedMesh;
  private readonly barrier: InstancedMesh;
  private readonly warning: InstancedMesh;
  private readonly coin: InstancedMesh;
  private readonly pine: InstancedMesh;
  private readonly broadleaf: InstancedMesh;
  private readonly rock: InstancedMesh;
  private readonly grass: InstancedMesh;

  constructor(
    look: Look,
    private readonly density: Density,
  ) {
    const { kinds } = look;
    const road = new Mesh(look.road.geometry, look.road.material);
    road.position.set(0, -0.1, -CHUNK_LENGTH / 2);
    road.receiveShadow = true;
    const land = new Mesh(look.land.geometry, look.land.material);
    land.position.set(0, -0.12, -CHUNK_LENGTH / 2);
    land.receiveShadow = true;

    const cells = ROWS_PER_CHUNK * LANES;
    this.container = instances(kinds.container, cells);
    this.trim = instances(kinds.trim, cells);
    this.barrier = instances(kinds.barrier, cells);
    this.warning = instances(kinds.lampOnBarrier, cells);
    this.coin = instances(kinds.coin, cells);
    this.pine = instances(kinds.pine, density.trees);
    this.broadleaf = instances(kinds.broadleaf, Math.ceil(density.trees / 4));
    this.rock = instances(kinds.rock, density.rocks);
    this.grass = instances(kinds.grass, density.grass);

    // The rails and lamps are the same on every stretch.
    const rails = instances(kinds.rail, 2);
    const posts = instances(kinds.post, 2);
    const bulbs = instances(kinds.bulb, 2);
    for (const [i, side] of [-1, 1].entries()) {
      this.put(rails, i, true, side * (ROAD_WIDTH / 2 + 0.25), 0, 0);
      const z = -CHUNK_LENGTH * (side < 0 ? 0.25 : 0.75);
      for (const mesh of [posts, bulbs]) this.put(mesh, i, true, side * (ROAD_WIDTH / 2 + 0.8), 0, z, 1, side < 0 ? 0 : Math.PI);
    }

    this.group.add(road, land, rails, posts, bulbs, this.container, this.trim, this.barrier, this.warning, this.coin);
    this.group.add(this.pine, this.broadleaf, this.rock, this.grass);
  }

  fill(next: () => Row, random: () => number): void {
    this.rows = [];
    for (let r = 0; r < ROWS_PER_CHUNK; r++) {
      const row = next();
      this.rows.push(row);
      for (let lane = 0; lane < LANES; lane++) {
        const at = r * LANES + lane;
        const cell = row.cells[lane];
        const x = laneX(lane);
        const z = -r * ROW_LENGTH;
        this.put(this.container, at, cell === 'wall', x, 0, z);
        this.put(this.trim, at, cell === 'wall', x, 0, z);
        this.put(this.barrier, at, cell === 'low', x, 0, z);
        this.put(this.warning, at, cell === 'low', x, 0, z);
        this.put(this.coin, at, cell === 'coin', x, 0.9, z);
        if (cell === 'wall') this.container.setColorAt(at, tint.setHex(CARGO[Math.floor(random() * CARGO.length)]!));
      }
    }
    // A side of the road at a random distance from it, thinning out further off.
    const beside = (near: number, far: number) => (random() < 0.5 ? -1 : 1) * (near + random() ** 1.6 * (far - near));
    const along = () => -random() * CHUNK_LENGTH;
    const turn = () => random() * Math.PI * 2;
    for (let i = 0; i < this.pine.count; i++) {
      this.put(this.pine, i, true, beside(5.6, 34), -0.1, along(), 0.8 + random(), turn());
      this.pine.setColorAt(i, tint.setHSL(0.3, 0.2, 0.75 + random() * 0.25));
    }
    for (let i = 0; i < this.broadleaf.count; i++) {
      this.put(this.broadleaf, i, true, beside(5.8, 24), -0.1, along(), 0.7 + random() * 0.7, turn());
      this.broadleaf.setColorAt(i, tint.setHSL(0.08 + random() * 0.12, 0.35, 0.7 + random() * 0.3));
    }
    for (let i = 0; i < this.rock.count; i++) {
      this.put(this.rock, i, true, beside(4.4, 20), 0, along(), 0.25 + random() ** 2 * 1.5, turn());
    }
    for (let i = 0; i < this.grass.count; i++) {
      this.put(this.grass, i, true, beside(3.85, 13), -0.08, along(), 0.6 + random() * 0.9, turn());
    }
    for (const child of this.group.children) {
      if (!(child instanceof InstancedMesh)) continue;
      child.instanceMatrix.needsUpdate = true;
      if (child.instanceColor) child.instanceColor.needsUpdate = true;
      child.computeBoundingSphere();
    }
  }

  /** Coins turn where they hang. */
  spin(seconds: number): void {
    for (let r = 0; r < this.rows.length; r++) {
      for (let lane = 0; lane < LANES; lane++) {
        if (this.rows[r]!.cells[lane] !== 'coin') continue;
        this.put(this.coin, r * LANES + lane, true, laneX(lane), 0.9, -r * ROW_LENGTH, 1, seconds * 3 + r);
      }
    }
    this.coin.instanceMatrix.needsUpdate = true;
  }

  collect(row: number, lane: number): void {
    this.rows[row]!.cells[lane] = 'empty';
    this.coin.setMatrixAt(row * LANES + lane, HIDDEN.matrix);
    this.coin.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const child of this.group.children) if (child instanceof InstancedMesh) child.dispose();
  }

  private put(mesh: InstancedMesh, at: number, shown: boolean, x: number, y: number, z: number, size = 1, turn = 0): void {
    if (!shown) {
      mesh.setMatrixAt(at, HIDDEN.matrix);
      return;
    }
    one.position.set(x, y, z);
    one.rotation.set(0, turn, 0);
    one.scale.set(size, size, size);
    one.updateMatrix();
    mesh.setMatrixAt(at, one.matrix);
  }
}

function instances(part: Part, count: number): InstancedMesh {
  const mesh = new InstancedMesh(part.geometry, part.material, count);
  mesh.castShadow = part.shadow === true;
  mesh.receiveShadow = part.shadow === true;
  return mesh;
}

/** The cell the runner is in, if any. */
export interface Touch {
  chunk: Chunk;
  row: number;
}

/** The endless road: chunks that move towards the runner and go round again. */
export class World {
  readonly group = new Group();
  private readonly chunks: Chunk[] = [];
  private readonly next: () => Row;
  private readonly random: () => number;
  private time = 0;

  constructor(seed: number, look: Look, density: Density) {
    this.next = mapGenerator(seed);
    this.random = seededRandom(seed + 1);
    for (let i = 0; i < CHUNKS; i++) {
      const chunk = new Chunk(look, density);
      chunk.group.position.z = -i * CHUNK_LENGTH + ROW_LENGTH * 2;
      chunk.fill(this.next, this.random);
      this.chunks.push(chunk);
      this.group.add(chunk.group);
    }
  }

  animate(seconds: number): void {
    this.time += seconds;
    this.chunks[0]!.spin(this.time);
    this.chunks[1]!.spin(this.time);
  }

  advance(distance: number): void {
    for (const chunk of this.chunks) chunk.group.position.z += distance;
    const first = this.chunks[0]!;
    // Once it's wholly behind the camera, it goes to the far end as a new stretch.
    if (first.group.position.z - CHUNK_LENGTH > 12) {
      first.group.position.z = this.chunks[CHUNKS - 1]!.group.position.z - CHUNK_LENGTH;
      first.fill(this.next, this.random);
      this.chunks.push(this.chunks.shift()!);
    }
  }

  /** The row within `reach` of `z`, where the runner is at 0 and ahead is negative. */
  rowNear(z: number, reach: number): Touch | null {
    for (const chunk of this.chunks) {
      const row = Math.round((chunk.group.position.z - z) / ROW_LENGTH);
      if (row < 0 || row >= ROWS_PER_CHUNK) continue;
      if (Math.abs(chunk.group.position.z - row * ROW_LENGTH - z) <= reach) return { chunk, row };
    }
    return null;
  }

  /** The nearest row with something in the way that the runner hasn't got past. */
  obstacle(): { row: Row; distance: number } | null {
    for (const chunk of this.chunks) {
      for (let r = 0; r < chunk.rows.length; r++) {
        const distance = r * ROW_LENGTH - chunk.group.position.z;
        const row = chunk.rows[r]!;
        if (distance > -PASSED && row.cells.some((cell) => cell === 'wall' || cell === 'low')) return { row, distance };
      }
    }
    return null;
  }

  dispose(): void {
    for (const chunk of this.chunks) chunk.dispose();
  }
}
