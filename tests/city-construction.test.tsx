import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { CONSTRUCTION_KEYS, constructionState, constructionAward, confirmedPart, constructionCopy, type ConstructionState } from "../src/features/city/construction";
import { cityGeometry, LOTS } from "../src/features/city/city-geometry";
import { CAMERA_LIMITS, zoomCityCamera, rotateCityCamera } from "../src/features/city/city-engine";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "./building-story-actions" && context.parentURL?.includes("/building-story.tsx")) return { url: "data:text/javascript,export const getBuildingStory=async()=>null;", shortCircuit: true };
  if(specifier === "../study-continuity/preference-actions" && context.parentURL?.includes("use-city-preferences"))return {url:"data:text/javascript,export const saveExperience=async()=>false;export const saveCityPreference=async()=>false;",shortCircuit:true};
  return nextResolve(specifier, context);
}, load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  if (url.endsWith("/next/navigation.js")) return { format: "module", source: "export const useRouter = () => ({refresh(){}});", shortCircuit: true };
  return nextLoad(url, context);
} });
const { ConstructionCity } = await import("../src/features/city/construction-city");
const { CompletionMoment } = await import("../src/features/focus/completion-card");
const state = (): ConstructionState => ({ parts: Object.fromEntries(CONSTRUCTION_KEYS.map(key => [key, 0])) as ConstructionState["parts"], target: null, active: null, pending: null, activity: [] });

test("unavailable, malformed and incomplete construction never become fake zero progress", () => {
  assert.equal(constructionState(null), null);
  assert.equal(constructionState({}), null);
  assert.equal(constructionState({ ...state(), parts: {} }), null);
  assert.deepEqual(constructionState(state()), state());
  for (const invalid of [-1, 13, 1.5, NaN, "1"]) {
    assert.equal(constructionState({ ...state(), parts: { ...state().parts, focus_tower: invalid } }), null);
  }
  assert.equal(constructionState({ ...state(), target: "unknown" }), null);
  assert.equal(constructionState({ ...state(), active: { sessionId: "session", key: "unknown" } }), null);
  assert.equal(constructionState({ ...state(), activity: [{ part: 1 }] }), null);
});
test("six buildings share twelve ordered bilingual pieces and do not use images", () => {
  assert.equal(new Set(CONSTRUCTION_KEYS).size, 6);
  assert.equal(constructionCopy.en.labels.length, 12);
  assert.equal(constructionCopy.ar.labels.length, 12);
  const bank = cityGeometry();
  for (const key of CONSTRUCTION_KEYS) {
    const building = bank.building(key, 12);
    assert.equal(building.parts.length, 12);
    assert.equal(new Set(building.parts).size, 12);
    assert.deepEqual(building.parts.map(part => part.name), Array.from({ length: 12 }, (_, i) => `part-${i + 1}`));
    for (const part of building.parts) {
      assert.ok(part.children.length > 0, `${key}: ${part.name} has real geometry`);
      assert.ok(part.children.every(child => child instanceof THREE.Mesh));
    }
    assert.equal(building.root.getObjectByName("construction-scaffold")?.visible, false);
  }
  assert.equal(new Set(Object.values(LOTS).map(lot => lot.join(","))).size, 6);
  bank.dispose();
});
test("every stage exposes exactly its saved pieces; scaffold only appears during construction", () => {
  const bank = cityGeometry();
  for (const key of CONSTRUCTION_KEYS) for (let count = 0; count <= 12; count++) {
    const building = bank.building(key, count);
    assert.equal(building.parts.filter(part => part.visible).length, count);
    assert.equal(building.root.getObjectByName("construction-scaffold")?.visible, count > 0 && count < 12);
  }
  bank.dispose();
});
test("architectural rooftop details differ between all six buildings", () => {
  const bank = cityGeometry();
  const signatures = CONSTRUCTION_KEYS.map(key => bank.building(key, 12).parts[10]!.children.map(child => {
    const mesh = child as THREE.Mesh;
    return [mesh.geometry.type, mesh.position.toArray(), mesh.scale.toArray(), mesh.rotation.toArray()];
  }));
  assert.equal(new Set(signatures.map(value => JSON.stringify(value))).size, 6);
  bank.dispose();
});
test("shared geometry is disposed once and district includes roads, trees, benches and lights", () => {
  const bank = cityGeometry(); const district = bank.district();
  assert.ok(district.children.length > 40);
  let disposed = 0;
  Object.values(bank.geometries).forEach(geometry => geometry.addEventListener("dispose", () => disposed++));
  bank.dispose(); assert.equal(disposed, 4);
});
test("zoom remains bounded and full orbit preserves height, distance and target", () => {
  const camera = new THREE.PerspectiveCamera(); const target = new THREE.Vector3(0, .8, 0);
  camera.position.set(17, 18, 21);
  for (let i = 0; i < 100; i++) zoomCityCamera(camera, target, 1);
  assert.ok(Math.abs(camera.position.distanceTo(target) - CAMERA_LIMITS.minDistance) < 1e-8);
  for (let i = 0; i < 100; i++) zoomCityCamera(camera, target, -1);
  assert.ok(Math.abs(camera.position.distanceTo(target) - CAMERA_LIMITS.maxDistance) < 1e-8);
  const before = camera.position.clone(); for (let i = 0; i < 16; i++) rotateCityCamera(camera, target);
  assert.ok(camera.position.distanceTo(before) < 1e-8);
  assert.ok(CAMERA_LIMITS.minPolarAngle > 0 && CAMERA_LIMITS.maxPolarAngle < Math.PI / 2);
  assert.deepEqual(target.toArray(), [0, .8, 0]);
});
test("celebration requires an exact recent server receipt and actual current part", () => {
  const at = "2026-10-09T20:00:00.000Z", now = Date.parse(at) + 1000;
  const receipt = { sessionId: "owned-session", key: "focus_tower" as const, part: 1, at };
  const data = { ...state(), parts: { ...state().parts, focus_tower: 1 }, activity: [receipt] };
  assert.deepEqual(confirmedPart(JSON.stringify(receipt), data, now), receipt);
  assert.equal(confirmedPart(JSON.stringify(receipt), state(), now), null);
  assert.equal(confirmedPart(JSON.stringify({ ...receipt, part: 2 }), data, now), null);
  assert.equal(confirmedPart(JSON.stringify({ ...receipt, sessionId: "foreign" }), data, now), null);
  assert.equal(confirmedPart(JSON.stringify(receipt), data, now + 300_000), null);
  assert.equal(confirmedPart(JSON.stringify(receipt), data, now - 2000), null);
  assert.equal(confirmedPart("not-json", data, now), null);
  assert.equal(constructionAward({ ...receipt, part: 13 }), null);
  assert.equal(constructionAward({ ...receipt, at: "invalid" }), null);
});
for (const locale of ["en", "ar"] as const) test(`native accessible building controls and real progress render in ${locale}`, () => {
  const data = state(); data.parts.focus_tower = 5;
  const html = renderToStaticMarkup(<ConstructionCity state={data} selected="focus_tower" locale={locale} onSelect={() => {}} saveTarget={async () => ({ ok: true })} />);
  assert.equal((html.match(/aria-controls="construction-details"/g) ?? []).length, 6);
  assert.match(html, /aria-valuenow="5"/);
  assert.match(html, /5 \/ 12/);
  assert.match(html, /5 \/ 72/);
  assert.match(html, /dir="ltr" role="img"/);
  assert.match(html, new RegExp(`dir="${locale === "ar" ? "rtl" : "ltr"}"`));
  assert.match(html, new RegExp(constructionCopy[locale].labels[5]));
  assert.match(html, new RegExp(constructionCopy[locale].loading));
});
test("complete city disables building selection for rewards but retains navigation and camera controls", () => {
  const data = state(); CONSTRUCTION_KEYS.forEach(key => { data.parts[key] = 12; });
  const html = renderToStaticMarkup(<ConstructionCity state={data} selected="focus_tower" locale="en" onSelect={() => {}} saveTarget={async () => ({ ok: true })} />);
  assert.match(html, /72 \/ 72/);
  assert.match(html, /Your city is complete/);
  assert.doesNotMatch(html, /Build here next/);
  assert.match(html, /Reset view/);
});
test("part receipt extends current completion without replacing timer, message or XP", () => {
  const part = { sessionId: "session", key: "focus_tower" as const, part: 1, at: "2026-10-09T20:00:00Z" };
  const html = renderToStaticMarkup(<CompletionMoment locale="en" message={0} xp={25} growth={null} part={part} />);
  assert.match(html, /Your session is recorded/); assert.match(html, /\+25 XP/);
  assert.match(html, /A new part was saved/); assert.match(html, /Foundations/);
  const noReceipt = renderToStaticMarkup(<CompletionMoment locale="en" message={0} xp={null} growth={null} />);
  assert.doesNotMatch(noReceipt, /A new part was saved/);
});

test("demo City exposes scene selection but no save, story RPC or receipt celebration",()=>{
 const html=renderToStaticMarkup(<ConstructionCity readOnly state={state()} selected="focus_tower" onSelect={()=>{}} saveTarget={async()=>{throw new Error("No demo save allowed")}} locale="en"/>);
 assert.doesNotMatch(html,/Building story/);assert.match(html,/disabled=""[^>]*>Build here next/);assert.doesNotMatch(html,/href="\/app\/focus"/);
});
