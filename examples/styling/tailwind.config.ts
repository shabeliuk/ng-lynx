import preset from '@lynx-js/tailwind-preset';

// `content` scans `.ts` files — Angular component templates are inline
// `template:` strings in the `.ts`, so that's where Tailwind finds the utility
// class names to keep. (A project using external `templateUrl` files would add
// `'./src/**/*.html'` too.) `@lynx-js/tailwind-preset` restricts Tailwind to
// only the utilities Lynx's CSS engine supports — see docs/guide/styling.md#tailwind.
//
// Plain syntax only, no `satisfies` or `import type`: Tailwind v3 loads this file through its
// own transform, which doesn't know some newer TypeScript.
const config = {
  content: ['./src/tailwind/**/*.ts'],
  presets: [preset],
};

export default config;
