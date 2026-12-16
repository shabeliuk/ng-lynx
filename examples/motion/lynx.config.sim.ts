// Builds for the simulators into a folder outside the repo, so a running `rspeedy dev`
// (which writes dist/) is never overwritten. MOTION_DIST and MOTION_ORIGIN set where.
import base from './lynx.config.ts';

const dist = process.env.MOTION_DIST ?? '/tmp/ng-lynx-motion-dist';
const origin = process.env.MOTION_ORIGIN ?? 'http://127.0.0.1:8811/';

export default {
  ...base,
  environments: { lynx: {} },
  output: { ...base.output, distPath: { root: dist }, cleanDistPath: true, assetPrefix: origin },
};
