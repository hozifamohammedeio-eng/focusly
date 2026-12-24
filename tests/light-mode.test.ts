import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createLagWatch, weakDevice } from "../src/features/performance/device";

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const weak = (gpu: string | null, memory: number | null = 8, cores: number | null = 8) => weakDevice({ gpu, memory, cores });

test("built-in laptop graphics and older phones get the lighter mode", () => {
  for (const name of [
    "ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)", "Intel(R) HD Graphics 520", "Mali-G52 MC2", "Adreno (TM) 610",
  ]) assert.equal(weak(name), true, name);
});

test("strong devices keep the full picture, and an unknown device is never called weak", () => {
  for (const name of ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)", "AMD Radeon RX Vega 56", "AMD Radeon RX 6600", "AMD Radeon(TM) 780M Graphics", "Apple GPU", "Adreno (TM) 740", "Mali-G715"])
    assert.equal(weak(name), false, name);
  assert.equal(weak(null, null, null), false);
  assert.equal(weak("Apple GPU", null, 4), false, "Safari does not report its memory");
  assert.equal(weak(null, 4, 4), true);
});

test("the lag watch needs a steady low frame rate, not one hitch", () => {
  const run = (fps: number, seconds: number, hitch = 0) => {
    let hits = 0; const watch = createLagWatch(() => hits++);
    for (let i = 0; i < fps * seconds; i++) { watch.frame(1 / fps); if (hitch && i % (fps * 2) === 0) watch.frame(hitch); }
    return hits;
  };
  assert.equal(run(30, 20), 1, "reported once");
  assert.equal(run(30, 8), 0, "not before two windows are over");
  assert.equal(run(60, 40), 0);
  assert.equal(run(60, 40, 0.9), 0, "loading pauses do not count");
});

test("drawing stops off the screen and in a hidden tab, for the drop and for the city", () => {
  const scene = read("features/city3d/scene.ts"), runtime = read("features/liquid/runtime.ts"), physics = read("features/liquid/physics.ts");
  assert.match(scene, /new IntersectionObserver\(e => \{ onScreen = .*else stop\(\); \}\); io\.observe\(canvas\)/);
  assert.match(scene, /function start\(\) \{ if \(raf \|\| !alive \|\| !prepared \|\| !onScreen \|\| document\.hidden\) return;/);
  assert.match(scene, /io\.disconnect\(\)/);
  assert.match(runtime, /if \(document\.hidden \|\| off\.signal\.aborted\) return;/);
  assert.match(physics, /if \(top > innerHeight \|\| top \+ across < 0\) return;/);
});

test("the lighter city keeps its shadows and glow, and shaders are prepared before the first draw", () => {
  const scene = read("features/city3d/scene.ts");
  assert.match(scene, /LIGHT_QUALITY: SceneQuality = \{ \.\.\.HIGH_QUALITY, maxDpr: 1\.15, calmFps: 30 \}/);
  assert.ok(scene.indexOf("await Promise.all(parts)") < scene.indexOf("prepared = true"));
  assert.match(read("features/city3d/city3d-experience.tsx"), /await instance\.ready;\n\s+if \(!alive \|\| failed\) return;/);
});
