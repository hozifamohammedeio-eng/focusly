import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { cityGeometry, LOTS } from "./city-geometry";
import { CONSTRUCTION_KEYS, type ConstructionState, type ConstructionAward } from "./construction";
import type { BuildingKey } from "./domain";

export const CAMERA_LIMITS = { minDistance: 13, maxDistance: 31, minPolarAngle: .3, maxPolarAngle: 1.25 } as const;
export function zoomCityCamera(camera: THREE.PerspectiveCamera, target: THREE.Vector3, direction: 1 | -1) {
  const offset = camera.position.clone().sub(target);
  offset.setLength(THREE.MathUtils.clamp(offset.length() * (direction === 1 ? .85 : 1.18), CAMERA_LIMITS.minDistance, CAMERA_LIMITS.maxDistance));
  camera.position.copy(target).add(offset);
}
export function rotateCityCamera(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
  const offset = camera.position.clone().sub(target).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 8);
  camera.position.copy(target).add(offset);
}
export type CityEngine = ReturnType<typeof createCityEngine>;
export function createCityEngine(host: HTMLDivElement, state: ConstructionState, options: {
  selected: BuildingKey; award: ConstructionAward | null; onSelect: (key: BuildingKey) => void; onFailure: () => void;
}) {
  const renderer = new THREE.WebGLRenderer({ antialias: document.documentElement.dataset.quality !== "light", alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(document.documentElement.dataset.quality === "light" ? 1 : Math.min(window.devicePixelRatio || 1, host.clientWidth < 600 ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement; host.appendChild(canvas);
  // Orbit is opt-in on touch: the page remains scrollable until enabled.
  const scene = new THREE.Scene(); const bank = cityGeometry(); scene.add(bank.district());
  const ambient = new THREE.HemisphereLight("#e9f0fa", "#787d65", 2.4); scene.add(ambient);
  const sun = new THREE.DirectionalLight("#fff1db", 2.5); sun.position.set(-8, 16, 9); scene.add(sun);
  // No shadow map, postprocessing, textures or continuous ambient animation.
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 100); camera.position.set(17, 18, 21);
  const controls = new OrbitControls(camera, canvas); controls.target.set(0, .8, 0);
  Object.assign(controls, CAMERA_LIMITS); controls.enablePan = false; controls.enableDamping = false;
  controls.rotateSpeed = .65; controls.zoomSpeed = .75; controls.update();
  const buildings = new Map<BuildingKey, ReturnType<typeof bank.building>>();
  const hitboxes: THREE.Mesh[] = [];
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const hitGeometry = new THREE.BoxGeometry(4.2, 1, 3.9);
  for (const key of CONSTRUCTION_KEYS) {
    const object = bank.building(key, state.parts[key]); const [x, z] = LOTS[key]; object.root.position.set(x, 0, z); scene.add(object.root); buildings.set(key, object);
    const hit = new THREE.Mesh(hitGeometry, hitMaterial); hit.userData.key = key; hit.position.set(x, .2, z); scene.add(hit); hitboxes.push(hit);
  }
  const selection = new THREE.Group(); scene.add(selection);
  for (const z of [-2.02, 2.02]) { const m = new THREE.Mesh(bank.geometries.box, bank.materials.accent); m.scale.set(4.45, .035, .035); m.position.set(0, .15, z); selection.add(m); }
  for (const x of [-2.2, 2.2]) { const m = new THREE.Mesh(bank.geometries.box, bank.materials.accent); m.scale.set(.035, .035, 4.05); m.position.set(x, .15, 0); selection.add(m); }
  let disposed = false, visible = true, raf = 0, touchOrbit = false;
  let life = false, lastLifeFrame = 0;
  const people = Array.from({ length: 4 }, (_, i) => {
    const root = new THREE.Group();
    const body = new THREE.Mesh(bank.geometries.cylinder, bank.materials.accent); body.scale.set(.12,.32,.12); body.position.y=.48; root.add(body);
    const head = new THREE.Mesh(bank.geometries.sphere, bank.materials.stone); head.scale.setScalar(.1); head.position.y=.76; root.add(head);
    const legs = [-.065,.065].map(x => { const leg=new THREE.Mesh(bank.geometries.box,bank.materials.metal); leg.scale.set(.05,.23,.05);leg.position.set(x,.2,0);root.add(leg);return leg; });
    root.position.set(i*2-3,0,i%2 ? .65 : -.65);root.visible=false;scene.add(root);return {root,legs};
  });
  let entering: { group: THREE.Group; started: number } | null = null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function frame(now: number) {
    raf = 0; if (disposed || !visible || document.hidden) return;
    if (life && !motion.matches && !entering && now - lastLifeFrame < 50) { invalidate(); return; }
    lastLifeFrame = now;
    if (life && !motion.matches) people.forEach((person,i) => { const phase=now/10000+i/4;person.root.position.x=Math.sin(phase*Math.PI*2)*6;person.legs.forEach((leg,j)=>{leg.rotation.x=Math.sin(now/180+i+j*Math.PI)*.22;}); });
    if (entering) {
      const fraction = Math.min(1, (now - entering.started) / 850); const ease = 1 - (1 - fraction) ** 3;
      entering.group.position.y = 2.4 * (1 - ease); entering.group.scale.setScalar(.82 + .18 * ease);
      if (fraction === 1 || motion.matches) { entering.group.position.y = 0; entering.group.scale.setScalar(1); entering = null; }
    }
    try { renderer.render(scene, camera); }
    catch { options.onFailure(); return; }
    if (entering || (life && !motion.matches)) invalidate();
  }
  function invalidate() { if (!raf && !disposed && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  function setLife(enabled: boolean) { life=enabled;people.forEach(person=>{person.root.visible=enabled;});invalidate(); }
  function select(key: BuildingKey) { const [x, z] = LOTS[key]; selection.position.set(x, 0, z); invalidate(); }
  function theme(night: boolean) {
    ambient.intensity = night ? .8 : 2.4; sun.intensity = night ? .6 : 2.5;
    sun.color.set(night ? "#b3c9ee" : "#fff1db"); bank.materials.lamp.emissiveIntensity = night ? 1.9 : .08;
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    if (/^(#|rgb|hsl)/.test(accent)) bank.materials.accent.color.setStyle(accent);
    invalidate();
  }
  function setInteraction(enabled: boolean) {
    touchOrbit = enabled;
    controls.enabled = !window.matchMedia("(max-width: 600px)").matches || touchOrbit;
    canvas.style.touchAction = controls.enabled ? "none" : "pan-y";
  }
  setInteraction(false);
  const onChange = () => invalidate(); controls.addEventListener("change", onChange); motion.addEventListener("change", onChange);
  const resize = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; setInteraction(touchOrbit); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); invalidate(); }); resize.observe(host);
  const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; } else invalidate(); }); visibility.observe(host);
  const onVisibility = () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } else invalidate(); }; document.addEventListener("visibilitychange", onVisibility);
  const onLost = (event: Event) => { event.preventDefault(); options.onFailure(); }; canvas.addEventListener("webglcontextlost", onLost);
  let down: { x: number; y: number; id: number } | null = null;
  const ray = new THREE.Raycaster(); const point = new THREE.Vector2();
  const pointerDown = (event: PointerEvent) => { if (event.isPrimary) down = { x: event.clientX, y: event.clientY, id: event.pointerId }; };
  const pointerUp = (event: PointerEvent) => {
    const start = down; down = null;
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7) return;
    const rect = canvas.getBoundingClientRect(); point.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    scene.updateMatrixWorld(true); ray.setFromCamera(point, camera);
    const hit = ray.intersectObjects(hitboxes, false)[0]; if (hit) options.onSelect(hit.object.userData.key as BuildingKey);
  };
  const cancelPointer = () => { down = null; };
  canvas.addEventListener("pointerdown", pointerDown); canvas.addEventListener("pointerup", pointerUp); canvas.addEventListener("pointercancel", cancelPointer);
  function update(next: ConstructionState, award: ConstructionAward | null) {
    for (const key of CONSTRUCTION_KEYS) {
      const building = buildings.get(key)!;
      building.parts.forEach((part, index) => { part.visible = index < next.parts[key]; });
      const scaffold = building.root.getObjectByName("construction-scaffold");
      if (scaffold) scaffold.visible = next.parts[key] > 0 && next.parts[key] < 12;
      const hit = hitboxes.find(mesh => mesh.userData.key === key)!;
      const height = next.parts[key] === 0 ? .2 : key === "focus_tower" ? 6.6 : 4.6;
      hit.scale.y = height; hit.position.y = height / 2 + .1;
    }
    if (award && !motion.matches) {
      if (entering) { entering.group.position.y = 0; entering.group.scale.setScalar(1); }
      const group = buildings.get(award.key)?.parts[award.part - 1];
      if (group) entering = { group, started: performance.now() };
    }
    invalidate();
  }
  update(state, options.award);
  select(options.selected); invalidate();
  return {
    select, theme, setInteraction, setLife, update,
    zoom(direction: 1 | -1) { zoomCityCamera(camera, controls.target, direction); controls.update(); invalidate(); },
    rotate() { rotateCityCamera(camera, controls.target); controls.update(); invalidate(); },
    reset() { camera.position.set(17, 18, 21); controls.target.set(0, .8, 0); controls.update(); invalidate(); },
    dispose() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(raf); resize.disconnect(); visibility.disconnect(); controls.removeEventListener("change", onChange); motion.removeEventListener("change", onChange); controls.dispose();
      document.removeEventListener("visibilitychange", onVisibility); canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", pointerDown); canvas.removeEventListener("pointerup", pointerUp); canvas.removeEventListener("pointercancel", cancelPointer);
      bank.dispose(); hitGeometry.dispose(); hitMaterial.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
