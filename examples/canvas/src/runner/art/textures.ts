/**
 * Every texture of the runner, painted on the GPU by a small shader: no picture files, nobody
 * else's art, and no waiting. (The same painting in JavaScript took 18 seconds on Android,
 * where Lynx's engine has no JIT.)
 */
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';

/** Noise that wraps at `period`, so a texture repeats without a seam. */
const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p, float period) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, period), b = mod(i + 1.0, period);
    return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
  }
  float layers(vec2 uv, float cells) {
    float sum = 0.0, total = 0.0, weight = 1.0, period = cells;
    for (int i = 0; i < 5; i++) {
      sum += weight * noise(uv * period, period);
      total += weight;
      weight *= 0.55;
      period *= 2.0;
    }
    return sum / total;
  }
`;

/** `body` answers a color (as seen, not linear) and, fourth, the height of the surface there. */
interface Recipe {
  size: number;
  bump: number;
  body: string;
}

/** The whole width of the road, a stretch long: grain, patches, tyre tracks, cracks and paint. */
const asphalt: Recipe = {
  size: 1024,
  bump: 1.3,
  body: /* glsl */ `
    float patchy = layers(uv, 4.0);
    float speck = hash(floor(uv * 512.0));
    float lane = fract(uv.x * 3.0);
    float track = exp(-pow(lane - 0.28, 2.0) / 0.004) + exp(-pow(lane - 0.72, 2.0) / 0.004);
    float crack = clamp(1.0 - abs(layers(uv, 6.0) - 0.5) * 90.0, 0.0, 1.0)
      * clamp((layers(uv + 0.5, 3.0) - 0.52) * 8.0, 0.0, 1.0);
    float shade = (46.0 + patchy * 34.0 + (speck - 0.5) * 30.0 - track * 9.0 - crack * 26.0) / 255.0;
    vec3 color = vec3(shade, shade, shade * 1.06);
    float worn = clamp(0.55 + (layers(uv, 24.0) - 0.4) * 2.2, 0.0, 1.0);
    bool dash = fract(uv.y * 4.0) < 0.55 && (abs(uv.x - 0.3333) < 0.006 || abs(uv.x - 0.6667) < 0.006);
    bool edge = abs(uv.x - 0.025) < 0.008 || abs(uv.x - 0.975) < 0.008;
    if (dash) color = mix(color, vec3(0.9, 0.9, 0.86), worn);
    if (edge) color = mix(color, vec3(0.93, 0.7, 0.16), worn);
    return vec4(color, patchy * 0.4 + speck * 0.6 - crack);
  `,
};

/** Verge and meadow: clumps of green over earth and pebbles. */
const ground: Recipe = {
  size: 512,
  bump: 2.4,
  body: /* glsl */ `
    float big = layers(uv, 3.0);
    float clump = layers(uv + vec2(0.3, 0.7), 16.0);
    vec3 earth = vec3(0.44, 0.35, 0.23);
    vec3 green = mix(vec3(0.24, 0.36, 0.13), vec3(0.5, 0.54, 0.2), clamp((clump - 0.35) * 2.5, 0.0, 1.0));
    float speck = (hash(floor(uv * 256.0)) - 0.5) * 0.13;
    vec3 color = mix(earth, green, clamp((big - 0.36) * 5.0, 0.0, 1.0)) + vec3(speck, speck, speck * 0.6);
    return vec4(color, clump + speck);
  `,
};

/** A side of a shipping container: ribs, a frame, rust from the bottom. White, to be tinted. */
const container: Recipe = {
  size: 512,
  bump: 2.0,
  body: /* glsl */ `
    float rib = sin(uv.x * 6.2831853 * 9.0);
    bool frame = uv.x < 0.035 || uv.x > 0.965 || uv.y < 0.035 || uv.y > 0.965;
    float rust = clamp((layers(uv, 8.0) + (1.0 - uv.y) * 0.35 - 0.74) * 6.0, 0.0, 1.0);
    float streak = layers(vec2(uv.x, uv.y * 0.125), 24.0);
    float shade = 0.82 + rib * 0.05 + (hash(floor(uv * 256.0)) - 0.5) * 0.05 - streak * 0.13;
    if (frame) shade = 0.6;
    vec3 color = mix(vec3(shade), vec3(0.5, 0.28, 0.13), rust);
    float height = frame ? 1.2 : clamp(rib * 2.0 + 0.5, 0.0, 1.0);
    return vec4(color, height - rust * 0.2);
  `,
};

/** A concrete road barrier with hazard stripes along its upper half. */
const hazard: Recipe = {
  size: 512,
  bump: 1.2,
  body: /* glsl */ `
    float dirt = layers(uv, 6.0);
    float grain = hash(floor(uv * 256.0));
    bool striped = uv.y > 0.5 && uv.y < 0.88;
    vec3 base = vec3(0.69, 0.67, 0.64);
    if (striped) base = fract(uv.x * 4.0 + uv.y * 2.0) < 0.5 ? vec3(0.96, 0.72, 0.1) : vec3(0.13);
    float grime = clamp((dirt - 0.5) * 2.0 + (0.25 - uv.y) * 1.6, 0.0, 1.0);
    vec3 color = mix(base, vec3(0.36, 0.31, 0.26), grime * 0.7) + (grain - 0.5) * 0.09;
    return vec4(color, dirt * 0.6 + grain * 0.4);
  `,
};

export interface Painted {
  map: Texture;
  normalMap: Texture;
  dispose(): void;
}

export interface Textures {
  asphalt: Painted;
  ground: Painted;
  container: Painted;
  hazard: Painted;
}

export function paintTextures(renderer: WebGLRenderer): Textures {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));

  const pass = (recipe: Recipe, normals: boolean): WebGLRenderTarget => {
    const target = new WebGLRenderTarget(recipe.size, recipe.size, {
      depthBuffer: false,
      // An sRGB target stores what is written to it in the curve the eye expects.
      colorSpace: normals ? NoColorSpace : SRGBColorSpace,
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      magFilter: LinearFilter,
      minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true,
      anisotropy: 8,
    });
    const material = new ShaderMaterial({
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 at;
        ${NOISE}
        vec4 pixel(vec2 uv) { uv = fract(uv); ${recipe.body} }
        void main() {
          ${
            normals
              ? `float e = 1.0 / ${recipe.size.toFixed(1)};
                 float dx = (pixel(at + vec2(e, 0.0)).a - pixel(at - vec2(e, 0.0)).a) * ${recipe.bump.toFixed(2)};
                 float dy = (pixel(at + vec2(0.0, e)).a - pixel(at - vec2(0.0, e)).a) * ${recipe.bump.toFixed(2)};
                 gl_FragColor = vec4(normalize(vec3(-dx, -dy, 1.0)) * 0.5 + 0.5, 1.0);`
              : 'gl_FragColor = vec4(pow(clamp(pixel(at).rgb, 0.0, 1.0), vec3(2.2)), 1.0);'
          }
        }`,
    });
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quad, camera);
    material.dispose();
    return target;
  };

  const make = (recipe: Recipe): Painted => {
    const color = pass(recipe, false);
    const normal = pass(recipe, true);
    return {
      map: color.texture,
      normalMap: normal.texture,
      dispose: () => {
        color.dispose();
        normal.dispose();
      },
    };
  };

  const textures = { asphalt: make(asphalt), ground: make(ground), container: make(container), hazard: make(hazard) };
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  return textures;
}
