import { assertProfile, validateAppMetadata } from './schema.js';
import { loadProfiles } from './registry.js';

const words = (value) => new Set(
  value.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3),
);

function overlap(a, b) {
  let count = 0;
  for (const word of a) if (b.has(word)) count += 1;
  return count;
}

export class DesignEngine {
  constructor(profiles = loadProfiles()) {
    const ids = new Set();
    this.profiles = profiles.map((profile) => {
      const valid = assertProfile(profile);
      if (ids.has(valid.app.id)) throw new Error(`Duplicate design profile: ${valid.app.id}`);
      ids.add(valid.app.id);
      return valid;
    });
  }

  list() {
    return this.profiles;
  }

  byId(profileId) {
    const profile = this.profiles.find((candidate) => candidate.app.id === profileId);
    if (!profile) throw new Error('Choose a design profile from the registry.');
    return profile;
  }

  /** Resolve validated application metadata to a validated design profile from the registry. */
  resolve(metadata) {
    const errors = validateAppMetadata(metadata);
    if (errors.length) throw new Error(errors.join('; '));

    const exact = this.profiles.find((profile) => profile.app.id === metadata.id);
    if (exact) {
      if (exact.app.category !== metadata.category) {
        throw new Error('Application metadata does not match the registered design profile.');
      }
      return assertProfile(exact);
    }

    const features = new Set(metadata.features.map((feature) => feature.toLowerCase()));
    const approach = words(`${metadata.purpose} ${metadata.audience}`);
    const candidates = this.profiles
      .filter((profile) => profile.app.category === metadata.category)
      .map((profile) => {
        const profileFeatures = new Set(profile.app.features.map((feature) => feature.toLowerCase()));
        const shared = [...features].filter((feature) => profileFeatures.has(feature)).length;
        return {
          profile,
          score: shared * 2 + overlap(approach, words(`${profile.app.purpose} ${profile.app.audience}`)),
        };
      })
      .sort((a, b) => b.score - a.score);

    if (!candidates.length) throw new Error('No registered design profile matches this application category.');
    return assertProfile(candidates[0].profile);
  }
}
