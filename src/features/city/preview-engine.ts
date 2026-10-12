import * as THREE from "three";
import { cityGeometry } from "./city-geometry";
import type { BuildingKey } from "./domain";
/** Same twelve geometry groups as full City. No clock, controls or animation loop. */
export function createPreviewEngine(host: HTMLDivElement, key: BuildingKey) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  const scene = new THREE.Scene(), bank = cityGeometry();
  const saved = bank.building(key, 0), ghost = bank.building(key, 0);
  ghost.root.getObjectByName("construction-scaffold")?.removeFromParent();
  const material = new THREE.MeshBasicMaterial({ color: "#9c91c2", transparent: true, opacity: .45, wireframe: true, depthWrite: false });
  ghost.root.traverse(node => { if (node instanceof THREE.Mesh) node.material = material; });
  scene.add(saved.root, ghost.root, new THREE.HemisphereLight("#f8f0e5", "#84919a", 3));
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 50); camera.position.set(7, 7, 10); camera.lookAt(0, 2.3, 0);
  host.appendChild(renderer.domElement);
  let visible = true, disposed = false;
  const draw = () => { if (!disposed && visible && !document.hidden) { try { renderer.render(scene, camera); } catch { host.dispatchEvent(new Event("preview-unavailable")); } } };
  const size = new ResizeObserver(() => { renderer.setSize(host.clientWidth, host.clientHeight); camera.aspect = host.clientWidth / Math.max(1, host.clientHeight); camera.updateProjectionMatrix(); draw(); }); size.observe(host);
  const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; draw(); }); visibility.observe(host);
  document.addEventListener("visibilitychange", draw);
  const lost = (event: Event) => { event.preventDefault(); host.dispatchEvent(new Event("preview-unavailable")); };
  renderer.domElement.addEventListener("webglcontextlost", lost);
  return {
    update(count: number, fraction: number) {
      saved.parts.forEach((part, i) => { part.visible = i < count; });
      const scaffold = saved.root.getObjectByName("construction-scaffold"); if (scaffold) scaffold.visible = count > 0 && count < 12;
      ghost.parts.forEach((part, i) => { part.visible = i === count && fraction > 0; part.scale.y = Math.max(.01, fraction); });
      draw();
    },
    dispose() { if (disposed) return; disposed = true; size.disconnect(); visibility.disconnect(); document.removeEventListener("visibilitychange", draw); renderer.domElement.removeEventListener("webglcontextlost", lost); bank.dispose(); material.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
