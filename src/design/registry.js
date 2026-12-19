import { REGISTERED_PROFILES } from './registry.data.js';
import { assertProfile } from './schema.js';

let cached = null;

/** The registry is data-only. Adding an application requires adding a profile, not a component. */
export function loadProfiles() {
  if (cached) return cached;
  const ids = new Set();
  const profiles = REGISTERED_PROFILES.map((profile, index) => {
    let valid;
    try {
      valid = assertProfile(profile);
    } catch (error) {
      throw new Error(`Registered profile ${index + 1} is invalid: ${error.message}`);
    }
    if (ids.has(valid.app.id)) throw new Error(`Duplicate registered profile: ${valid.app.id}`);
    ids.add(valid.app.id);
    return valid;
  });
  cached = Object.freeze(profiles);
  return cached;
}
