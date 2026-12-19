import assert from 'node:assert/strict';
import test from 'node:test';
import { loadProfiles } from '../src/design/registry.js';
import { DesignEngine } from '../src/design/engine.js';
import { assertProfile, validateProfile } from '../src/design/schema.js';
import { themeTokens } from '../src/design/theme.js';

const profiles = loadProfiles();
const coastline = profiles.find((profile) => profile.app.id === 'coastline');

test('the registry contains visibly distinct non-gaming design profiles', () => {
  assert.ok(profiles.length >= 5);
  assert.ok(coastline);
  assert.equal(coastline.app.name, 'Coastline');
  const unique = (pick) => new Set(profiles.map(pick)).size;
  assert.equal(unique((profile) => profile.app.category), profiles.length);
  assert.equal(unique((profile) => profile.design.composition.layout), profiles.length);
  assert.equal(unique((profile) => profile.design.navigation.style), profiles.length);
  assert.equal(unique((profile) => profile.design.motion.preset), profiles.length);
  assert.equal(unique((profile) => profile.design.theme.type.display), profiles.length);
  assert.equal(unique((profile) => profile.design.imagery.id), profiles.length);
  assert.equal(unique((profile) => profile.design.composition.sections.find((section) => section.component === 'Hero').props.variant), profiles.length);
  for (const profile of profiles) {
    assert.deepEqual(validateProfile(profile), []);
    assert.equal(profile.design.composition.sections.length >= 2, true);
    assert.doesNotMatch(`${profile.app.name} ${profile.app.purpose} ${profile.app.category}`, /Dying Light|Candy Crush|Counter-Strike|Call of Duty|EA SPORTS FC|Barcelona|SBC|Ultimate Team/i);
  }
});

test('the engine resolves metadata to a validated profile and rejects mismatches', () => {
  const engine = new DesignEngine();
  for (const profile of engine.list()) {
    assert.equal(engine.resolve(profile.app), profile);
  }
  const fallback = engine.resolve({ ...coastline.app, id: 'new-coast-app', name: 'New Coast' });
  assert.equal(fallback.app.id, 'coastline');
  assert.throws(
    () => engine.resolve({ ...coastline.app, id: 'coastline', category: 'travel-wrong' }),
    /does not match/,
  );
  assert.throws(
    () => engine.resolve({ ...coastline.app, id: 'unknown-app', category: 'unknown-category' }),
    /No registered design profile/,
  );
  assert.throws(() => engine.resolve({ ...coastline.app, features: [] }), /features/);
});

test('malformed and unsafe profile data is rejected instead of reaching the renderer', () => {
  const base = structuredClone(coastline);
  const invalid = (mutate, pattern) => {
    const profile = structuredClone(base);
    mutate(profile);
    const errors = validateProfile(profile);
    assert.ok(errors.length > 0, 'expected a validation error');
    if (pattern) assert.ok(errors.some((error) => pattern.test(error)), errors.join('; '));
    assert.throws(() => assertProfile(profile));
  };

  invalid((profile) => { profile.design.brand = '<script>alert(1)</script>'; profile.design.html = '<img onerror=alert(1)>'; }, /not allowed/);
  invalid((profile) => { profile.design.theme.colors.ink = 'red'; }, /#rrggbb/);
  invalid((profile) => { profile.design.theme.type.display = 'comic-sans'; }, /must be one of/);
  invalid((profile) => { profile.design.motion.duration = 10; }, /must be 0.2-1.2/);
  invalid((profile) => { profile.design.imagery.id = 'remote-image'; }, /must be one of/);
  invalid((profile) => { profile.design.composition.sections[0].component = 'Script'; }, /must be one of/);
  invalid((profile) => { profile.design.composition.sections[0].props.style = 'background:url(javascript:alert(1))'; }, /not allowed/);
  invalid((profile) => {
    profile.design.imagery.page = 'javascript:alert(1)';
  }, /url is not allowed/);
  invalid((profile) => {
    profile.design.imagery.page = 'https://example.com/phish';
  }, /url is not allowed/);
  invalid((profile) => { profile.design.composition.sections[1].id = 'briefing'; }, /duplicate section id/);
  invalid((profile) => { profile.design.navigation.items[0].id = 'missing'; }, /missing target/);
  invalid((profile) => { profile.design.composition.sections.push({ id: 'references', component: 'References', width: 'full', props: { items: [{ title: 'Bad', source: 'bad', url: 'javascript:alert(1)' }] } }); profile.design.navigation.items.push({ id: 'references', label: 'Sources' }); }, /url is not allowed/);
});

test('accessor properties are rejected without being executed', () => {
  const profile = structuredClone(coastline);
  const colors = profile.design.theme.colors;
  let executed = false;
  Object.defineProperty(profile.design.theme, 'colors', {
    enumerable: true,
    configurable: true,
    get() { executed = true; return colors; },
  });
  const errors = validateProfile(profile);
  assert.equal(executed, false);
  assert.ok(errors.some((error) => /accessors are not allowed/.test(error)));
});

test('a new application profile can join the registry without changing renderer code', () => {
  const engine = new DesignEngine();
  const extra = structuredClone(coastline);
  extra.app.id = 'trail-notes';
  extra.app.name = 'Trail Notes';
  extra.app.category = 'outdoors';
  extra.app.features = ['Trail shortlist', 'Packing checklist'];
  const extended = new DesignEngine([...engine.list(), extra]);
  const resolved = extended.resolve(extra.app);
  assert.equal(resolved.app.id, 'trail-notes');
  assert.equal(resolved.design.imagery.id, 'coast');
  assert.equal(resolved.design.navigation.style, 'rail');
  assert.equal(themeTokens(resolved)['--dx-display'], themeTokens(coastline)['--dx-display']);
  assert.throws(() => new DesignEngine([...engine.list(), extra, structuredClone(extra)]), /Duplicate design profile/);
});
