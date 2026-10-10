import * as THREE from "three";
import type { BuildingKey } from "./domain";
import { CONSTRUCTION_KEYS } from "./construction";

export const LOTS: Record<BuildingKey, [number, number]> = {
  focus_tower: [-5.2, -4], knowledge_center: [0, -4], library_district: [5.2, -4],
  science_lab: [-5.2, 4], language_academy: [0, 4], planner_hall: [5.2, 4],
};
export function cityGeometry() {
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1), sphere: new THREE.SphereGeometry(1, 14, 10),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 12), cone: new THREE.ConeGeometry(1, 1, 4),
  };
  const material = (color: string, options: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .83, ...options });
  const materials = {
    stone: material("#d9d2c4"), concrete: material("#b2b7b4"), metal: material("#606e73"),
    roof: material("#526c73"), glass: material("#9dbbc4", { metalness: .2, roughness: .3 }),
    grass: material("#8fa68b"), leaf: material("#688970"), bark: material("#8c7460"), road: material("#82918f"),
    lamp: material("#ffe5ae", { emissive: "#ffcf7b", emissiveIntensity: .08 }),
    crane: material("#c3a578"), accent: material("#7772a0"),
  };
  const walls = ["#c7ccc1", "#dad1bd", "#cab8a5", "#afc6c5", "#c3bdd1", "#bdc6ce"].map(color => material(color));
  function mesh(parent: THREE.Object3D, kind: keyof typeof geometries, mat: THREE.Material, size: [number, number, number], at: [number, number, number]) {
    const node = new THREE.Mesh(geometries[kind], mat);
    node.scale.set(...size); node.position.set(...at); parent.add(node); return node;
  }
  function tree(parent: THREE.Object3D, x: number, z: number, scale = 1) {
    mesh(parent, "cylinder", materials.bark, [.08, .55 * scale, .08], [x, .35 * scale, z]);
    mesh(parent, "sphere", materials.leaf, [.35 * scale, .5 * scale, .35 * scale], [x, .88 * scale, z]);
  }
  function lamp(parent: THREE.Object3D, x: number, z: number) {
    mesh(parent, "box", materials.metal, [.055, .9, .055], [x, .6, z]);
    mesh(parent, "box", materials.lamp, [.19, .16, .19], [x, 1.12, z]);
  }
  function building(key: BuildingKey, count: number) {
    const root = new THREE.Group(); root.name = key;
    const wall = walls[CONSTRUCTION_KEYS.indexOf(key)]!;
    const height = key === "focus_tower" ? 1.45 : key === "library_district" ? .9 : 1;
    const parts = Array.from({ length: 12 }, (_, i) => { const g = new THREE.Group(); g.name = `part-${i + 1}`; root.add(g); g.visible = i < count; return g; });
    const box = (part: number, mat: THREE.Material, size: [number, number, number], at: [number, number, number]) => mesh(parts[part - 1]!, "box", mat, [size[0], size[1] * height, size[2]], [at[0], at[1] * height, at[2]]);
    box(1, materials.concrete, [2.9, .2, 2.7], [0, .16, 0]);
    for (const x of [-1.15, 1.15]) for (const z of [-1.05, 1.05]) box(2, materials.stone, [.18, 1.35, .18], [x, .92, z]);
    // A real front doorway, rather than a complete opaque wall.
    for (const x of [-.83, .83]) box(3, wall, [.95, 1.28, .14], [x, .93, 1.13]);
    box(3, wall, [.75, .3, .14], [0, 1.42, 1.13]);
    box(4, wall, [2.5, 1.28, .14], [0, .93, -1.13]);
    for (const x of [-1.26, 1.26]) box(5, wall, [.14, 1.28, 2.25], [x, .93, 0]);
    box(6, materials.stone, [2.85, .17, 2.6], [0, 1.65, 0]);
    for (const x of [-1.05, 1.05]) for (const z of [-.96, .96]) box(7, materials.stone, [.16, 1.23, .16], [x, 2.3, z]);
    for (const z of [-1.04, 1.04]) box(8, wall, [2.32, 1.1, .12], [0, 2.28, z]);
    for (const x of [-1.15, 1.15]) box(8, wall, [.12, 1.1, 1.95], [x, 2.28, 0]);
    for (const y of [.95, 2.28]) for (const x of [-.76, .76]) for (const z of [-1.12, 1.22]) {
      box(9, materials.metal, [.53, .66, .035], [x, y, z]);
      box(9, materials.glass, [.44, .54, .05], [x, y, z + (z < 0 ? -.025 : .025)]);
    }
    if (key === "library_district" || key === "planner_hall") {
      const roof = mesh(parts[9]!, "cone", materials.roof, [2.2, .67 * height, 2.04], [0, 3.05 * height, 0]); roof.rotation.y = Math.PI / 4;
    } else box(10, materials.roof, [2.7, .19, 2.45], [0, 2.98, 0]);
    // Six silhouettes, each with actual geometry and a distinct rooftop job.
    if (key === "focus_tower") {
      mesh(parts[10]!, "cylinder", materials.stone, [.42, .85, .42], [0, 3.4 * height, 0]);
      mesh(parts[10]!, "cone", materials.roof, [.62, .95, .62], [0, 3.96 * height, 0]);
      mesh(parts[10]!, "sphere", materials.lamp, [.12, .12, .12], [0, 4.32 * height, 0]);
    } else if (key === "knowledge_center") {
      mesh(parts[10]!, "sphere", materials.roof, [.9, .7, .9], [0, 3.02, 0]);
      mesh(parts[10]!, "cylinder", materials.stone, [.1, .45, .1], [0, 3.77, 0]);
    } else if (key === "science_lab") {
      for (const x of [-.75, .75]) box(11, materials.metal, [.44, .46, .54], [x, 3.3, -.3]);
      box(11, materials.glass, [1.1, .3, .7], [0, 3.27, .55]);
    } else if (key === "language_academy") {
      for (const x of [-.8, 0, .8]) { box(11, materials.metal, [.04, .75, .04], [x, 3.46, 0]); box(11, x ? wall : materials.accent, [.36, .25, .045], [x + .16, 3.66, 0]); }
    } else if (key === "planner_hall") {
      box(11, wall, [.72, .66, .44], [0, 3.58, .6]);
      const clock = mesh(parts[10]!, "cylinder", materials.stone, [.26, .03, .26], [0, 3.63, .84]); clock.rotation.x = Math.PI / 2;
      box(11, materials.metal, [.035, .18, .045], [0, 3.7, .87]); box(11, materials.metal, [.16, .035, .045], [.07, 3.63, .87]);
    } else {
      // Library roof lantern and a portico-like bookshelf emblem.
      box(11, materials.glass, [.74, .5, .64], [0, 3.43, 0]);
      for (let i = 0; i < 5; i++) box(11, i % 2 ? wall : materials.stone, [.14, .34 + i % 2 * .08, .14], [-.36 + i * .18, 3.52, .4]);
    }
    for (const x of [-1.8, 1.8]) { tree(parts[11]!, x, -.7, .85); lamp(parts[11]!, x, 1.1); }
    mesh(parts[11]!, "box", materials.grass, [3.8, .05, .5], [0, .12, -1.65]);
    const scaffold = new THREE.Group(); scaffold.name = "construction-scaffold"; scaffold.visible = count > 0 && count < 12; root.add(scaffold);
    for (const x of [-1.62, 1.62]) for (const z of [-1.42, 1.42]) mesh(scaffold, "box", materials.metal, [.035, 3.2 * height, .035], [x, 1.6 * height, z]);
    for (const y of [1, 2.4]) for (const z of [-1.42, 1.42]) mesh(scaffold, "box", materials.metal, [3.3, .04, .045], [0, y * height, z]);
    mesh(scaffold, "box", materials.crane, [.13, 4.4 * height, .13], [1.85, 2.2 * height, -1.7]);
    mesh(scaffold, "box", materials.crane, [3.5, .13, .13], [.75, 4.35 * height, -1.7]);
    mesh(scaffold, "box", materials.metal, [.024, .8, .024], [-.75, 4.0 * height, -1.7]);
    return { root, parts };
  }
  function district() {
    const root = new THREE.Group();
    mesh(root, "box", materials.concrete, [18, .24, 14], [0, -.12, 0]);
    mesh(root, "box", materials.grass, [17.8, .035, 13.8], [0, .02, 0]);
    mesh(root, "box", materials.road, [17.5, .04, 2], [0, .06, 0]);
    for (const x of [-2.6, 2.6]) mesh(root, "box", materials.road, [.7, .04, 13.4], [x, .06, 0]);
    for (let x = -8; x <= 8; x += 2) mesh(root, "box", materials.stone, [.6, .015, .045], [x, .088, 0]);
    mesh(root, "cylinder", materials.stone, [1.18, .06, 1.18], [0, .11, 0]);
    mesh(root, "cylinder", materials.roof, [.55, .15, .55], [0, .19, 0]);
    mesh(root, "sphere", materials.glass, [.36, .16, .36], [0, .26, 0]);
    for (const x of [-8, 8]) for (const z of [-5.8, -1.8, 1.8, 5.8]) tree(root, x, z, 1.1);
    for (const x of [-6.5, -3.8, 3.8, 6.5]) {
      mesh(root, "box", materials.bark, [.7, .1, .28], [x, .4, 1.45]);
      mesh(root, "box", materials.bark, [.7, .33, .06], [x, .6, 1.6]);
      for (const offset of [-.25, .25]) mesh(root, "box", materials.metal, [.05, .35, .22], [x + offset, .23, 1.45]);
      lamp(root, x, -1.4);
    }
    for (const [x, z] of Object.values(LOTS)) mesh(root, "box", materials.stone, [4.25, .045, 3.9], [x, .09, z]);
    return root;
  }
  return { geometries, materials, building, district, dispose() { Object.values(geometries).forEach(g => g.dispose()); [...Object.values(materials), ...walls].forEach(m => m.dispose()); } };
}
