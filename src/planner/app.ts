// The Planner's identity, read from the manifest it ships: one source for the settings page's version line.

import manifest from "../../apps/planner/public/manifest.json" with { type: "json" };

export const APP_NAME = manifest.name;
export const APP_VERSION = manifest.version;
