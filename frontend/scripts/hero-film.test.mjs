import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = path.join(__dirname, '..', 'src', 'components', 'web', 'heroFilm.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const hero = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('beats never overlap and leave quiet handoff gaps', () => {
  for (let step = 0; step <= 1000; step += 1) {
    const states = hero.computeBeatStates(step / 1000);
    const visible = states.filter((state) => state.opacity > 0.0001);
    assert.ok(visible.length <= 1, `two beats visible at ${step / 1000}`);
    const total = states.reduce((sum, state) => sum + state.opacity, 0);
    assert.ok(total <= 1.0001, `opacity sum ${total} at ${step / 1000}`);
    for (const state of states) {
      assert.ok(state.opacity >= 0 && state.opacity <= 1);
      assert.ok(Number.isFinite(state.translateY));
    }
  }
  for (const gap of [0.34, 0.66]) {
    const states = hero.computeBeatStates(gap);
    assert.ok(states.every((state) => state.opacity === 0), `expected a quiet gap at ${gap}`);
  }
});

test('arrival starts complete and mic live ends complete', () => {
  const first = hero.computeBeatStates(0);
  assert.equal(first[0].opacity, 1);
  assert.equal(first[1].opacity, 0);
  assert.equal(first[2].opacity, 0);
  const last = hero.computeBeatStates(1);
  assert.equal(last[0].opacity, 0);
  assert.equal(last[1].opacity, 0);
  assert.equal(last[2].opacity, 1);
});

test('chapter targets land inside each beat hold and match the active index', () => {
  let previous = -1;
  hero.BEAT_CHAPTERS.forEach((chapter, index) => {
    assert.ok(chapter.targetProgress > previous, 'chapter targets should ascend');
    previous = chapter.targetProgress;
    const states = hero.computeBeatStates(chapter.targetProgress);
    assert.equal(states[index].opacity, 1, `${chapter.id} should be fully visible at its target`);
    states.forEach((state, otherIndex) => {
      if (otherIndex !== index) assert.equal(state.opacity, 0);
    });
    assert.equal(hero.getActiveBeatIndex(chapter.targetProgress), index);
  });
  assert.equal(hero.getActiveBeatIndex(0.33), 0);
  assert.equal(hero.getActiveBeatIndex(0.35), 1);
  assert.equal(hero.getActiveBeatIndex(0.65), 1);
  assert.equal(hero.getActiveBeatIndex(0.67), 2);
});

test('frame index and load window stay bounded and nearest-first', () => {
  assert.equal(hero.frameIndexForProgress(-1, 96), 0);
  assert.equal(hero.frameIndexForProgress(1.5, 96), 95);
  assert.equal(hero.frameIndexForProgress(Number.NaN, 96), 0);
  const window = hero.buildLoadWindow(2, 10, 3);
  assert.deepEqual(window, [2, 1, 3, 0, 4, 5]);
  const edge = hero.buildLoadWindow(0, 10, 2);
  assert.deepEqual(edge, [0, 1, 2]);
  assert.equal(new Set(edge).size, edge.length);
  assert.ok(edge.every((idx) => idx >= 0 && idx < 10));
  assert.deepEqual(hero.buildLoadWindow(4, 1, 5), [0]);
});

test('frame, poster, and calm URLs follow the manifest patterns', () => {
  const manifest = {
    version: 2,
    frameCount: 96,
    fps: 24,
    width: 1600,
    height: 900,
    pattern: 'desktop/frame_{index}.webp',
    pad: 4,
    poster: 'poster.webp',
    calm: 'calm.webp',
    mobile: {
      width: 624,
      height: 1352,
      pattern: 'mobile/shot_{index}.webp',
      pad: 3,
      poster: 'poster-mobile.webp',
    },
  };
  assert.equal(hero.buildFrameUrl(0, manifest, 'desktop'), '/hero-frames/desktop/frame_0001.webp');
  assert.equal(hero.buildFrameUrl(8, manifest, 'mobile'), '/hero-frames/mobile/shot_009.webp');
  assert.equal(hero.getPosterUrl(manifest, 'desktop'), '/hero-frames/poster.webp');
  assert.equal(hero.getPosterUrl(manifest, 'mobile'), '/hero-frames/poster-mobile.webp');
  assert.equal(hero.getCalmUrl(manifest, 'desktop'), '/hero-frames/calm.webp');
  assert.equal(hero.getCalmUrl(manifest, 'mobile'), '/hero-frames/poster-mobile.webp');
});

test('bundled manifest and responsive hero assets exist', () => {
  const manifestPath = path.join(__dirname, '..', 'src', 'data', 'hero-film-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.frameCount, 96);
  assert.ok(manifest.mobile?.pattern);
  const publicRoot = path.join(__dirname, '..', 'public', 'hero-frames');
  for (const file of [manifest.poster, manifest.calm, manifest.mobile.poster, manifest.mobile.calm]) {
    assert.ok(fs.existsSync(path.join(publicRoot, file)), `missing ${file}`);
  }
  for (const index of [0, 47, 83, 95]) {
    const desktop = hero.buildFrameUrl(index, manifest, 'desktop').replace(/^\/hero-frames\//, '');
    const mobile = hero.buildFrameUrl(index, manifest, 'mobile').replace(/^\/hero-frames\//, '');
    assert.ok(fs.existsSync(path.join(publicRoot, desktop)), `missing ${desktop}`);
    assert.ok(fs.existsSync(path.join(publicRoot, mobile)), `missing ${mobile}`);
  }
});
