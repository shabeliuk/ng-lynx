import preset from '@lynx-js/tailwind-preset';

// The styling variant's: Angular's templates are inline in the .ts files.
const config = {
  content: ['./src/variants/styling/**/*.ts'],
  presets: [preset],
};

export default config;
