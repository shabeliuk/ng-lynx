// iOS only: has run.mjs stop the app from outside Maestro. See open.yaml.
const response = http.get(ORIGIN + '__stop-app');
if (!response.ok) throw new Error('run.mjs could not stop the app: see its output.');
