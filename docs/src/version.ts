// The released framework version, read from its package.json at build time, so the site never
// shows a stale number. The release commit bumps it; the docs deploy follows main.
import { version } from "../../packages/ashlarjs/package.json";

export const VERSION: string = version;
