import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizedPalette } from '../src/frontend/design.ts';
import { normalizePreferences, resolveForHost } from '../src/frontend/preferences.ts';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url),'utf8');
const manifest = JSON.parse(read('manifest.json'));

test('factory defaults use Outline, Termix colors and text-only Method while preserving saved choices', () => {
 const prefs=normalizePreferences({});
 for(const [key,value] of [['layoutVariant','outline'],['colorMode','theme']]){
  assert.equal(manifest.contributes.settings.user.find(field=>field.key===key).default,value);
  assert.equal(prefs[key],value);
  assert.ok(read('src/frontend/designer.tsx').includes(`['${key}','${value}']`));
 }
 assert.equal(prefs.methodConfig.showIcon,false);
 assert.equal(prefs.methodConfig.showLabel,true);
 const saved=normalizePreferences({layoutVariant:'pill',colorMode:'custom',methodConfig:JSON.stringify({showIcon:true})});
 assert.equal(saved.layoutVariant,'pill');assert.equal(saved.colorMode,'custom');assert.equal(saved.methodConfig.showIcon,true);
});

test('Catppuccin is the default on every factory path', () => {
 assert.equal(manifest.contributes.settings.user.find(f=>f.key==='palettePreset').default, 'catppuccin');
 assert.equal(normalizedPalette(undefined),'catppuccin');
 assert.equal(normalizedPalette('unknown'),'catppuccin');
 assert.equal(normalizePreferences({}).palettePreset,'catppuccin');
 assert.equal(resolveForHost(normalizePreferences({}),{}).palettePreset,'catppuccin');
 assert.equal(resolveForHost(normalizePreferences({}),{compositionOverride:'{}'}).palettePreset,'catppuccin');
 assert.match(read('src/frontend/designer.tsx'),/\['palettePreset','catppuccin'\]/);
 assert.equal(normalizePreferences({palettePreset:'gruvbox'}).palettePreset,'gruvbox', 'a saved choice must survive changing the default');
});
