/**
 * Living City 3D scene. A TypeScript port of the approved prototype (focusly-city-reference.html,
 * three.js 0.160) running on the bundled three.js. Loaded lazily by city3d-experience.tsx only.
 *
 * Owns WebGL only: the React layer owns all text, selection state, the card and the intro copy.
 * The scene positions three overlay elements it is given (tip, leader line, fade) like the prototype.
 * Everything it creates is released by dispose(). It never reads or writes progress anywhere.
 */
import * as T from "three";
import { createSlowWatch } from "./capability";
import { BUILDINGS, TOUR_SKY, TOTAL_FLOORS, UPGRADE_COUNT, type CityProgress, type TimeOfDay } from "./model";
import { clearOfPill } from "./tip-place";

export type SceneQuality = { shadows: boolean; groundSize: number; bloom: boolean; maxDpr: number; /** Frames a second while nobody touches the city; 0 = every frame. */ calmFps: number };
export const HIGH_QUALITY: SceneQuality = { shadows: true, groundSize: 3072, bloom: true, maxDpr: 1.5, calmFps: 0 };
/** For weak devices: the same city, light and shadows, with fewer pixels and a calmer frame rate. */
export const LIGHT_QUALITY: SceneQuality = { ...HIGH_QUALITY, maxDpr: 1.15, calmFps: 30 };

export type SceneOverlay = {
  tip: HTMLElement; lead: SVGSVGElement; fade: HTMLElement;
  card: () => HTMLElement | null; intro: () => HTMLElement | null;
  /** The time-of-day pill: the hover tip keeps clear of it. */
  pill: () => HTMLElement | null;
  /** [building name, "n of m"] for the hover tip. */
  tipText: (k: number, floors: number) => [string, string];
};

export type SceneOptions = {
  progress: CityProgress; tod: TimeOfDay; dir: "rtl" | "ltr"; quality?: SceneQuality;
  calm: () => boolean; overlay: SceneOverlay;
  onPick: (k: number) => void; onFailure: () => void; onSlow?: () => void;
};

export type CityScene = {
  /** Resolves when the first picture is on the canvas. Until then the driver prepares the shaders in the background. */
  ready: Promise<void>;
  setProgress(p: CityProgress, pulse?: number): void;
  select(k: number): void;
  setTod(t: TimeOfDay, fade?: boolean): void;
  /** Intro step effects (0..3). Never writes progress: the real progress is restored by endTour(). */
  tour(step: number, clockTod: TimeOfDay): void;
  endTour(clockTod: TimeOfDay): void;
  refit(): void;
  stats(): { calls: number; triangles: number; dpr: number };
  dispose(): void;
};

type V3 = [number, number, number];
type Shape = { a: number; b?: number; n?: number; k?: number; r?: number; x?: number; z?: number };
type Floor = { y0?: number; y1: number; sec: (t: number) => Shape; seg?: number; rows?: number; cols?: number; sd?: number; cap?: number };
type Landmark = {
  k: number; g: T.Group; plane: T.Plane; m: T.MeshStandardMaterial; u: FacadeUniforms; gu: Glow;
  parts: { a: T.Mesh; b: T.Mesh }[]; deck: T.Group; slab: T.Mesh; gard: T.Group; crown: T.Group; halo: T.Mesh[];
  orb: T.Mesh | undefined; cur: number; trim: number; t2: number; t3: number;
};
type Glow = { uH: { value: number }; night: { value: number }; time: { value: number }; sel: { value: number } };
type FacadeUniforms = { trim: T.IUniform<number>; pulse: T.IUniform<number>; rib: T.IUniform<number>; dia: T.IUniform<number>; night: T.IUniform<number> };

const PI = Math.PI, SEC = PI / 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const TODS = [
  { top: 0x2f7fd0, mid: 0x8cc4ee, hor: 0xb4dcf6, sun: [-0.55, 0.72, 0.42], sc: 0xfff0d8, si: 3.1, amb: 0.85, night: 0, exp: 0.9, sea: 0x17638a },
  { top: 0x232a63, mid: 0x8c4f86, hor: 0xf58d5c, sun: [-0.82, 0.24, -0.5], sc: 0xffc592, si: 2.3, amb: 0.8, night: 0.72, exp: 1, sea: 0x1b2850 },
  { top: 0x050817, mid: 0x101a3c, hor: 0x2f3763, sun: [0.5, 0.7, 0.45], sc: 0x8ea6e6, si: 0.75, amb: 0.62, night: 1, exp: 1.12, sea: 0x070d20 },
] as const;

const COLORS: Record<string, number> = { hero: 0xf3ead8, sail: 0x8fc3d6, twin: 0x9aa6bd, needle: 0xf0ece2, gem: 0x7fa8c9, deco: 0xcdb48e, hex: 0xa9b8d8, wave: 0xeef0ee, arch: 0xc7b59a, lib: 0xe6d6bb, park: 0xbfe0dc, arena: 0xe2ded4 };

export function createCityScene(canvas: HTMLCanvasElement, options: SceneOptions): CityScene {
  const Q0 = options.quality ?? HIGH_QUALITY, { overlay, calm } = options;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const L = BUILDINGS;
  const S = { p: options.progress.floors.map((s, k) => ({ s, u: options.progress.upgrades[k] ?? 0 })), sel: -1, tod: options.tod as number };
  let real = S.p.map(p => ({ ...p }));
  const sum = () => S.p.reduce((a, p) => a + p.s, 0);

  const G = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  G.shadowMap.enabled = Q0.shadows; G.shadowMap.type = T.PCFShadowMap; G.shadowMap.autoUpdate = false;
  G.localClippingEnabled = true; G.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 1, 1600);
  const U0 = { night: { value: 0.7 }, time: { value: 0 } };
  const fog = new T.Fog(0xffffff, 270, 900); scene.fog = fog;
  const sun = new T.DirectionalLight(0xffffff, 2); sun.castShadow = Q0.shadows; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25;
  Object.assign(sun.shadow.camera, { left: -122, right: 122, top: 122, bottom: -122, near: 1, far: 420 });
  scene.add(sun, sun.target);
  const textures: T.Texture[] = [];

  /* sky, reused as the reflection map */
  const skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() }, sun: { value: new T.Vector3() }, sc: { value: new T.Color() }, night: U0.night };
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,sun,sc;uniform float night;
 float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i.xyx),h((i+vec2(1,0)).xyx),f.x),mix(h((i+vec2(0,1)).xyx),h((i+1.).xyx),f.x),f.y);}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);
 vec3 c=mix(hor,mid,smoothstep(0.,.13,y));c=mix(c,top,smoothstep(.07,.42,y));
 vec2 q=v.xz/(y+.12)*1.5;float cl=n(q)*.55+n(q*2.3)*.3+n(q*5.)*.15;cl=smoothstep(.52,.82,cl)*smoothstep(.02,.2,y);
 c=mix(c,mix(hor*1.05,vec3(1.),.35*(1.-night)),cl*(.55-.35*night));
 float s=max(dot(v,normalize(sun)),0.);c+=sc*(pow(s,9.)*.3+pow(s,700.)*3.);
 vec3 g=floor(v*230.);c+=step(.9975,h(g))*smoothstep(.75,1.,night)*smoothstep(.05,.3,y)*.9;
 gl_FragColor=vec4(c,1.);}`,
  });
  scene.add(new T.Mesh(new T.SphereGeometry(900, 32, 20), skyMat));
  const envScene = new T.Scene(); envScene.add(new T.Mesh(new T.SphereGeometry(90, 32, 20), skyMat));
  const pm = new T.PMREMGenerator(G); let envRT: T.WebGLRenderTarget | null = null;

  /* glass facade: windows are computed per floor, so there are no texture files */
  function facade(o: { color?: number | undefined; rib?: number | undefined; dia?: number | undefined; side?: T.Side | undefined } = {}) {
    const m = new T.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: 0.6, metalness: 0.1, side: o.side ?? T.FrontSide });
    const u: FacadeUniforms = { trim: { value: 0 }, pulse: { value: -99 }, rib: { value: o.rib ?? 0 }, dia: { value: o.dia ?? 0 }, night: U0.night };
    m.userData.u = u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTrim: u.trim, uPulse: u.pulse, uRib: u.rib, uDia: u.dia, uNight: u.night });
      s.vertexShader = "attribute float aC,aS;varying vec2 vF;flat varying vec2 vI;varying float vUp;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
   vec4 wp=vec4(position,1.);
   #ifdef USE_INSTANCING
   wp=instanceMatrix*wp;
   #endif
   wp=modelMatrix*wp;vF=vec2(uv.x*aC,wp.y/1.05);vI=vec2(floor(aS),aC);vUp=abs(normal.y);`);
      s.fragmentShader = "varying vec2 vF;flat varying vec2 vI;varying float vUp;uniform float uTrim,uPulse,uRib,uDia,uNight;float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}\n" + s.fragmentShader
        .replace("#include <color_fragment>", `#include <color_fragment>
   vec2 g=vF,f=fract(g),w=fwidth(g);float wall=1.-smoothstep(.55,.8,vUp);
   vec2 e=smoothstep(vec2(.06,.12)-w*.5,vec2(.06,.12)+w,f)*smoothstep(vec2(.06,.2)-w*.5,vec2(.06,.2)+w,1.-f);
   float fd=clamp(1.7-max(w.x,w.y)*1.8,0.,1.),win=mix(.62,e.x*e.y,fd)*wall;
   vec2 id=floor(g);float r=hh(id+vI.x*17.),fl=hh(vec2(id.y,vI.x*3.1)),lit=step(1.-(.26+.34*step(.8,fl)),r);
   vec3 wc=mix(vec3(1.,.62,.27),mix(vec3(1.,.86,.66),vec3(.7,.85,1.),step(.86,hh(id.yx+vI.x))),hh(id*1.7+3.));
   float glow=mix(.2,lit*e.x*e.y*(.55+.7*hh(id+9.)),fd)*wall*uNight;
   vec3 frame=diffuseColor.rgb;diffuseColor.rgb=mix(frame,frame*vec3(.16,.2,.26),win);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(.62,.13,win);")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=mix(.05,.86,win);")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
   totalEmissiveRadiance+=wc*glow*1.7+vec3(1.,.66,.25)*exp(-abs(vF.y*1.05-uPulse)*.32)*1.5*wall;
   float ln=0.;
   if(uRib>0.){float a=abs(fract(vF.x/vI.y*uRib+.5)-.5)*vI.y/uRib;ln=max(ln,1.-smoothstep(.07,.13+fwidth(vF.x),a));}
   if(uDia>0.){vec2 q=vec2(vF.x/vI.y*uDia,vF.y/6.);float a=abs(fract(q.x+q.y*.5)-.5),b=abs(fract(q.x-q.y*.5)-.5),k=min(a,b);ln=max(ln,1.-smoothstep(.02,.035+fwidth(q.x)+fwidth(q.y)*.5,k));}
   float bd=abs(fract(vF.y/10.+.5)-.5)*10.;ln=max(ln,1.-smoothstep(.1,.2+w.y,bd));
   totalEmissiveRadiance+=vec3(1.,.6,.2)*ln*wall*uTrim*(.5+1.9*uNight);`);
    };
    m.customProgramCacheKey = () => "fac";
    return m;
  }

  /* a loft: any cross-section carried up a height curve */
  function pt(s: Shape, a: number): [number, number] {
    let x = Math.cos(a), z = Math.sin(a);
    if (s.k) { const q = 2 * PI / s.k, m = ((a % q) + q) % q - q / 2, r = Math.cos(PI / s.k) / Math.cos(m); x *= r; z *= r; }
    else if (s.n && s.n !== 2) { x = Math.sign(x) * Math.abs(x) ** (2 / s.n); z = Math.sign(z) * Math.abs(z) ** (2 / s.n); }
    x *= s.a; z *= s.b ?? s.a;
    const c = Math.cos(s.r || 0), d = Math.sin(s.r || 0);
    return [x * c - z * d + (s.x || 0), x * d + z * c + (s.z || 0)];
  }
  function loft({ y0 = 0, y1, sec, seg = 32, rows = 24, cols = 24, sd = 1, cap = 1 }: Floor) {
    const P: number[] = [], N: number[] = [], UV: number[] = [], C: number[] = [], Sd: number[] = [], A = (i: number) => i / seg * 2 * PI + PI / 4;
    const add = (p: number[], n: number[], u: number, v: number) => { P.push(...p); N.push(...n); UV.push(u, v); C.push(cols); Sd.push(sd); };
    const ring = (t: number) => { const s = sec(t), y = lerp(y0, y1, t); return Array.from({ length: seg + 1 }, (_, i): V3 => { const q = pt(s, A(i)); return [q[0], y, q[1]]; }); };
    let a = ring(0);
    for (let j = 0; j < rows; j++) {
      const b = ring((j + 1) / rows);
      for (let i = 0; i < seg; i++) {
        const p = a[i]!, q = a[i + 1]!, r = b[i + 1]!, s = b[i]!;
        const d1: V3 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], d2: V3 = [s[0] - q[0], s[1] - q[1], s[2] - q[2]];
        const nx = d2[1] * d1[2] - d2[2] * d1[1], ny = d2[2] * d1[0] - d2[0] * d1[2], nz = d2[0] * d1[1] - d2[1] * d1[0];
        const l = Math.hypot(nx, ny, nz) || 1, n = [nx / l, ny / l, nz / l];
        const u = i / seg, w = (i + 1) / seg, v = j / rows;
        for (const [x, uu] of [[p, u], [r, w], [q, w], [p, u], [s, u], [r, w]] as [V3, number][]) add(x, n, uu, v);
      }
      a = b;
    }
    if (cap) { const s = sec(1), c = [s.x || 0, y1, s.z || 0]; for (let i = 0; i < seg; i++) for (const x of [c, a[i + 1]!, a[i]!]) add(x, [0, 1, 0], 0, 0); }
    const g = new T.BufferGeometry();
    for (const [k, v, n] of [["position", P, 3], ["normal", N, 3], ["uv", UV, 2], ["aC", C, 1], ["aS", Sd, 1]] as [string, number[], number][]) g.setAttribute(k, new T.Float32BufferAttribute(v, n));
    return g;
  }

  /* ---------- ground: a flower-shaped island, ring roads, a lagoon ---------- */
  const coast = (a: number) => 112 - 7 * Math.cos(a * 6), RINGS = [31, 63, 97], PL = L.slice(1);
  const spokeD = (x: number, z: number) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), q = Math.round(a / SEC) * SEC; return Math.abs(Math.sin(a - q)) * r; };
  const ringD = (r: number) => Math.min(...RINGS.map(q => Math.abs(q - r)));
  const lmD = (x: number, z: number) => Math.min(...PL.map(l => Math.hypot(l.x - x, l.z - z) - l.pad));
  function groundTex(lights: boolean) {
    const Z = lights ? Math.min(1024, Q0.groundSize) : Q0.groundSize, W = 250, c = document.createElement("canvas"); c.width = c.height = Z;
    const x = c.getContext("2d")!, k = Z / W, m = Z / 2;
    const disc = (X: number, Y: number, r: number, col: string) => { x.fillStyle = col; x.beginPath(); x.arc(m + X * k, m + Y * k, r * k, 0, 7); x.fill(); };
    const ring = (r: number, w: number, col: string, d: number[] = []) => { x.strokeStyle = col; x.lineWidth = w * k; x.setLineDash(d.map(v => v * k)); x.beginPath(); x.arc(m, m, r * k, 0, 7); x.stroke(); };
    const sp = (w: number, col: string, d: number[] = []) => {
      x.strokeStyle = col; x.lineWidth = w * k; x.setLineDash(d.map(v => v * k));
      for (let i = 0; i < 6; i++) { const a = i * SEC; x.beginPath(); x.moveTo(m + Math.cos(a) * 27 * k, m + Math.sin(a) * 27 * k); x.lineTo(m + Math.cos(a) * (i ? 97 : 112) * k, m + Math.sin(a) * (i ? 97 : 112) * k); x.stroke(); }
    };
    x.fillStyle = lights ? "#000" : "#5b8f50"; x.fillRect(0, 0, Z, Z);
    if (!lights) {
      // Blob radius scales with the texture so smaller ground textures keep the same look.
      const px = Z / 3072;
      for (let i = 0; i < 2400; i++) { x.fillStyle = rnd() < 0.5 ? "#6a9f5b55" : "#4c7d4655"; x.beginPath(); x.arc(rnd() * Z, rnd() * Z, (8 + rnd() * 30) * px, 0, 7); x.fill(); }
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) * SEC; x.strokeStyle = "#e2d8c0"; x.lineWidth = 1 * k; x.setLineDash([]); x.beginPath(); x.arc(m + Math.cos(a) * 63 * k, m + Math.sin(a) * 63 * k, 24 * k, 0, 7); x.stroke(); }
    }
    for (const r of RINGS) ring(r, 6.6, lights ? "#000" : "#d9d2c4"); sp(6.6, lights ? "#000" : "#d9d2c4");
    for (const r of RINGS) ring(r, 4.4, lights ? "#2a1606" : "#3c4048"); sp(4.4, lights ? "#2a1606" : "#3c4048");
    for (const r of RINGS) ring(r, 0.2, lights ? "#8a5a22" : "#f0e6cc", [1.6, 1.6]); sp(0.2, lights ? "#8a5a22" : "#f0e6cc", [1.6, 1.6]);
    for (const l of PL) {
      disc(l.x, l.z, l.pad + 1, lights ? "#3a200a" : "#d9d2c4"); disc(l.x, l.z, l.pad, lights ? "#0c0703" : l.big ? "#68a35c" : "#bfb6a6");
      if (!l.big) { x.strokeStyle = lights ? "#c07a2a" : "#efe8da"; x.lineWidth = 0.3 * k; x.setLineDash([]); x.beginPath(); x.arc(m + l.x * k, m + l.z * k, (l.pad - 1.2) * k, 0, 7); x.stroke(); }
    }
    disc(0, 0, 28, lights ? "#3a200a" : "#d9d2c4");
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / W, 1 / W); t.offset.set(0.5, 0.5);
    textures.push(t); return t;
  }
  const isle = new T.Shape();
  for (let i = 0; i <= 240; i++) { const a = i / 240 * 2 * PI, r = coast(a); if (i) isle.lineTo(Math.cos(a) * r, Math.sin(a) * r); else isle.moveTo(r, 0); }
  const gm = new T.MeshStandardMaterial({ map: groundTex(false), emissiveMap: groundTex(true), emissive: 0xffffff, roughness: 0.95, envMapIntensity: 0.6 });
  const ground = new T.Mesh(new T.ExtrudeGeometry(isle, { depth: 3, bevelEnabled: false }), [gm, new T.MeshStandardMaterial({ color: 0xb9a98d, roughness: 0.9 })]);
  ground.rotation.x = -PI / 2; ground.position.y = -3; ground.receiveShadow = true; scene.add(ground);
  const seaU = { ...skyU, sea: { value: new T.Color() }, time: U0.time, fc: { value: new T.Color() } };
  const sea = new T.Mesh(new T.CircleGeometry(880, 64), new T.ShaderMaterial({
    uniforms: seaU,
    vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
    fragmentShader: `varying vec3 w;uniform vec3 sea,hor,mid,sun,sc;uniform float night,time;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec3 v=normalize(cameraPosition-w);float D=length(cameraPosition-w),r=length(w.xz),k=clamp(1.-D/600.,0.,1.);
 vec2 p=w.xz;float a=n(p*.35+time*.35)+.5*n(p*.9-time*.5),b=n(p.yx*.35-time*.3)+.5*n(p.yx*.9+time*.4);
 vec3 N=normalize(vec3((a-.75)*.35*k,1.,(b-.75)*.35*k));float F=.04+.96*pow(1.-max(dot(v,N),0.),4.);
 vec3 q=reflect(-v,N),c=mix(sea,mix(hor,mid,smoothstep(0.,.35,q.y)),clamp(F,0.,.92));
 c+=sc*pow(max(dot(q,normalize(sun)),0.),160.)*1.6;
 float s=n(vec2(atan(p.y,p.x)*70.,r*.3+time*.12));c+=vec3(1.,.56,.2)*exp(-max(r-112.,0.)/11.)*(.35+.65*s)*night*.42;
 c+=vec3(.55,.8,.85)*smoothstep(4.,0.,abs(r-117.-2.*a))*(1.-night)*.25;
 c=mix(c,hor,smoothstep(260.,820.,D));gl_FragColor=vec4(c,1.);}`,
  }));
  sea.rotation.x = -PI / 2; sea.position.y = -2.4; scene.add(sea);
  {
    const lag = new T.Mesh(new T.RingGeometry(15, 27, 96), sea.material); lag.rotation.x = -PI / 2; lag.position.y = 0.1; scene.add(lag);
    const m = new T.MeshStandardMaterial({ color: 0xe9e3d7, roughness: 0.6 });
    const add = (g: T.BufferGeometry, x: number, y: number, z: number, r = 0) => { const b = new T.Mesh(g, m); b.position.set(x, y, z); b.rotation.y = r; b.castShadow = b.receiveShadow = true; scene.add(b); };
    add(new T.CylinderGeometry(15.6, 16.4, 0.9, 72), 0, 0.2, 0); add(new T.CylinderGeometry(14.4, 14.8, 0.6, 72), 0, 0.9, 0);
    for (let i = 0; i < 6; i++) add(new T.BoxGeometry(14, 0.5, 3.4), Math.cos(i * SEC) * 21.5, 0.6, Math.sin(i * SEC) * 21.5, -i * SEC);
  }

  /* ---------- quiet low buildings, instanced; they appear as total progress grows ---------- */
  type Item = { k: string; x: number; z: number; y: number; w: number; h: number; d: number; rank: number; c: T.Color; sd: number; g: number; set?: boolean; q: T.Quaternion };
  const unit: Record<string, T.BufferGeometry> = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 28), oct: new T.CylinderGeometry(0.54, 0.54, 1, 8) };
  for (const k in unit) unit[k]!.translate(0, 0.5, 0);
  unit.oct!.rotateY(PI / 8);
  const COL = [0xf1efea, 0xe4e9ee, 0xd9cdb8, 0xc8d6e0, 0xf6f3ec, 0xb9cbd6].map(c => new T.Color(c)), GREEN = new T.Color(0x5b9a4c), items: Item[] = [], YA = new T.Vector3(0, 1, 0);
  const put = (k: string, x: number, z: number, y: number, w: number, h: number, d: number, rank: number, c: T.Color, sd: number, rot: number) =>
    items.push({ k, x, z, y, w, h, d, rank, c, sd, g: 0, q: new T.Quaternion().setFromAxisAngle(YA, rot) });
  const homes: [number, number][] = [];
  for (const r of [37.5, 54, 71, 88, 104]) {
    const n = Math.floor(2 * PI * r / 11.5);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 * (r % 2)) / n * 2 * PI + rnd() * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r > coast(a) - 6 || spokeD(x, z) < 6 || ringD(r) < 5.5 || lmD(x, z) < 4.6 || rnd() < 0.3) continue;
      homes.push([x, z]);
      const w = 4 + rnd() * 2.4, h = (r < 60 ? 5 : 3.4) + rnd() * (r < 60 ? 9 : 5.5), c = COL[rnd() * COL.length | 0]!, sd = rnd() * 90 | 0, rk = clamp(r / 112 * 0.7 + rnd() * 0.3, 0.03, 0.98), t = rnd(), rot = -a;
      if (t < 0.42) { let y = 0, q = w * 1.15; const m = 2 + (rnd() * 2.4 | 0); for (let j = 0; j < m; j++) { const H = h / m * (1 - 0.12 * j); put("cyl", x, z, y, q, H, q, rk, c, sd + j, rot); put("cyl", x, z, y + H, q * 0.95, 0.2, q * 0.95, rk, GREEN, sd, rot); y += H; q *= 0.72; } }
      else if (t < 0.72) { put("box", x, z, 0, w * 0.8, h, w * 1.35, rk, c, sd, rot); put("box", x, z, h, w * 0.72, 0.2, w * 1.25, rk, GREEN, sd, rot); put("box", x, z, h * 0, w * 1.25, h * 0.42, w * 0.8, rk, c, sd + 2, rot); }
      else { put("oct", x, z, 0, w, h * 1.25, w, rk, c, sd, rot); put("oct", x, z, h * 1.25, w * 0.6, h * 0.25, w * 0.6, rk, c, sd + 1, rot); put("cyl", x, z, h * 1.5, 0.16, h * 0.35, 0.16, rk, c, sd, rot); }
    }
  }
  const fm = facade(), inst: Record<string, T.InstancedMesh & { a?: Item[] }> = {}, M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3();
  for (const k in unit) {
    const a = items.filter(o => o.k === k), g = unit[k]!, m = new T.InstancedMesh(g, fm, a.length) as T.InstancedMesh & { a?: Item[] };
    inst[k] = m; m.a = a;
    g.setAttribute("aC", new T.InstancedBufferAttribute(new Float32Array(a.map(o => o.w < 0.5 ? 1 : Math.max(4, Math.round(o.w / (k === "box" ? 0.62 : 0.2))))), 1));
    g.setAttribute("aS", new T.InstancedBufferAttribute(new Float32Array(a.map(o => o.sd)), 1));
    a.forEach((o, i) => m.setColorAt(i, o.c)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  function setCity(dt: number) {
    let mv = false;
    for (const k in inst) {
      const m = inst[k]!; let ch = false;
      m.a!.forEach((o, i) => {
        const t = o.rank <= clamp(sum() / TOTAL_FLOORS + 0.06) ? 1 : 0; if (o.g === t && o.set) return;
        o.g = dt < 0 ? t : Math.abs(t - o.g) < 0.004 ? t : lerp(o.g, t, 1 - Math.exp(-dt * (2 + o.rank * 2.4))); o.set = true; ch = true;
        const g = Math.max(o.g, 0.0001); M.compose(V.set(o.x, o.y * g + (o.g ? 0 : -5), o.z), o.q, Sc.set(o.w, o.h * g, o.d)); m.setMatrixAt(i, M);
      });
      if (ch) { m.instanceMatrix.needsUpdate = true; mv = true; }
    }
    return mv;
  }

  /* ---------- trees, lamps, cars, maglev, air taxis ---------- */
  const treeG = new T.IcosahedronGeometry(1, 1);
  { const p = treeG.attributes.position!; for (let i = 0; i < p.count; i++) { const s = 1 + 0.18 * Math.sin(p.getX(i) * 7 + p.getY(i) * 5 + p.getZ(i) * 9); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } treeG.computeVertexNormals(); }
  const treeM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true, envMapIntensity: 0.7 });
  function trees(list: number[][], parent: T.Object3D) {
    const m = new T.InstancedMesh(treeG, treeM, list.length), c = new T.Color();
    list.forEach((t, i) => { const [x, z, r, y = 0] = t as [number, number, number, number?]; M.compose(V.set(x, y + r * 0.95, z), Q, Sc.set(r, r * 1.25, r)); m.setMatrixAt(i, M); m.setColorAt(i, c.setHSL(0.27 + rnd() * 0.09, 0.42, 0.24 + rnd() * 0.12)); });
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m;
  }
  const tl: number[][] = [];
  const tree = (x: number, z: number, s: number) => { const r = Math.hypot(x, z); if (r > coast(Math.atan2(z, x)) - 2.5 || r < 29 || spokeD(x, z) < 4.4 || ringD(r) < 4.4 || lmD(x, z) < 1.4 || homes.some(h => Math.hypot(h[0] - x, h[1] - z) < 5.2)) return; tl.push([x, z, s]); };
  for (let i = 0; i < 70; i++) { const a = rnd() * 2 * PI, r = 34 + rnd() * 74, cx = Math.cos(a) * r, cz = Math.sin(a) * r, n = 4 + rnd() * 8; for (let j = 0; j < n; j++) tree(cx + (rnd() - 0.5) * 11, cz + (rnd() - 0.5) * 11, 0.7 + rnd() * 1.1); }
  for (const r of [27.9, 35.2, 58.8, 67.2, 101.4]) for (let i = 0, n = 2 * PI * r / 5.4 | 0; i < n; i++) {
    const a = i / n * 2 * PI;
    if (r < 29) { if (spokeD(Math.cos(a) * r, Math.sin(a) * r) > 4) tl.push([Math.cos(a) * r, Math.sin(a) * r, 0.7]); }
    else tree(Math.cos(a) * r, Math.sin(a) * r, 0.75);
  }
  trees(tl, scene);
  const dot = document.createElement("canvas"); dot.width = dot.height = 64;
  { const x = dot.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(0.18, "#ffffffb0"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const dotT = new T.CanvasTexture(dot); textures.push(dotT);
  const lp: number[] = [];
  for (const r of [...RINGS, 27.4]) for (let i = 0, n = 2 * PI * r / 7 | 0; i < n; i++) { const a = i / n * 2 * PI, q = r < 28 ? r : r + 3; lp.push(Math.cos(a) * q, 1.5, Math.sin(a) * q); }
  for (let s = 0; s < 6; s++) for (let r = 36; r < 96; r += 7) for (const o of [-3, 3]) lp.push(Math.cos(s * SEC) * r - Math.sin(s * SEC) * o, 1.5, Math.sin(s * SEC) * r + Math.cos(s * SEC) * o);
  for (let i = 0; i < 170; i++) { const a = i / 170 * 2 * PI, r = coast(a) - 1.2; lp.push(Math.cos(a) * r, 1, Math.sin(a) * r); }
  const lampM = new T.PointsMaterial({ map: dotT, color: 0xffb45c, size: 3.4, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  scene.add(new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(lp, 3)), lampM));
  type Car = { kind: number; r?: number; a?: number; y?: number; dir: number; s: number; p: number };
  const NC = 150, NT = 9, NP = 16, NA = NC + NT + NP, cars: Car[] = [];
  const carM = new T.InstancedMesh(new T.BoxGeometry(1.25, 0.5, 0.62).translate(0, 0.3, 0), new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.4 }), NA);
  const cp = new Float32Array(NA * 6), cc = new Float32Array(NA * 6);
  for (let i = 0; i < NA; i++) {
    const dir = rnd() < 0.5 ? 1 : -1, kind = i < NC ? (rnd() < 0.62 ? 0 : 1) : i < NC + NT ? 2 : 3;
    cars.push(kind === 0 ? { kind, r: RINGS[rnd() * 3 | 0]! + dir * 0.95, dir, s: 4 + rnd() * 4, p: rnd() * 2 * PI }
      : kind === 1 ? { kind, a: (rnd() * 6 | 0) * SEC, dir, s: 4 + rnd() * 4, p: 30 + rnd() * 66 }
        : kind === 2 ? { kind, r: 50, y: 6.4, dir: 1, s: 13, p: -(i - NC) * 0.066 }
          : { kind, r: 22 + rnd() * 70, y: 34 + rnd() * 56, dir, s: 6 + rnd() * 7, p: rnd() * 2 * PI });
    carM.setColorAt(i, new T.Color(kind === 2 ? 0xf5a83c : kind === 3 ? 0xffffff : [0xf4f4f4, 0x2a2e36, 0xc9d4dc, 0x3f78b8, 0xf5a83c][rnd() * 5 | 0]));
    cc.set(kind === 3 ? [1, 0.8, 0.5, 0.5, 0.8, 1] : [1, 0.9, 0.7, 1, 0.14, 0.07], i * 6);
  }
  carM.frustumCulled = false; scene.add(carM);
  const carP = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(cp, 3)).setAttribute("color", new T.BufferAttribute(cc, 3)),
    new T.PointsMaterial({ map: dotT, size: 2, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
  carP.frustumCulled = false; scene.add(carP);
  const cq = new T.Quaternion();
  function drive(dt: number) {
    const v = clamp(sum() / TOTAL_FLOORS + 0.12);
    cars.forEach((c, i) => {
      let x: number, y = c.y || 0, z: number, a: number;
      if (c.kind === 1) { c.p += c.dir * c.s * dt; if (c.p > 96) c.p = 30; if (c.p < 30) c.p = 96; x = Math.cos(c.a!) * c.p - Math.sin(c.a!) * 0.95 * c.dir; z = Math.sin(c.a!) * c.p + Math.cos(c.a!) * 0.95 * c.dir; a = -c.a!; }
      else { c.p += c.dir * c.s / c.r! * dt; x = Math.cos(c.p) * c.r!; z = Math.sin(c.p) * c.r!; a = -c.p + PI / 2; }
      if ((i % NC) / NC > v) y = -30;
      const s = c.kind === 2 ? 2.5 : c.kind === 3 ? 1.3 : 1;
      M.compose(V.set(x, y, z), cq.setFromAxisAngle(YA, a), Sc.set(s, c.kind === 2 ? 2.6 : s * 0.9, c.kind === 2 ? 2.2 : s)); carM.setMatrixAt(i, M);
      const f = 0.8 * s * c.dir, X = Math.cos(a) * f, Z = -Math.sin(a) * f, t = c.kind === 0 || c.kind > 1 ? -1 : 1;
      cp.set([x + X * t, y + 0.5, z + Z * t, x - X * t, y + 0.5, z - Z * t], i * 6);
    });
    carM.instanceMatrix.needsUpdate = true; carP.geometry.attributes.position!.needsUpdate = true;
  }
  /* maglev track */
  {
    const m = new T.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.4 }), t = new T.Mesh(new T.TorusGeometry(50, 0.42, 8, 160), m);
    t.rotation.x = PI / 2; t.position.y = 6; t.castShadow = true; scene.add(t);
    const p = new T.InstancedMesh(new T.CylinderGeometry(0.28, 0.45, 6, 8).translate(0, 3, 0), m, 36);
    for (let i = 0; i < 36; i++) { const a = (i + 0.5) / 36 * 2 * PI; M.makeTranslation(Math.cos(a) * 50, 0, Math.sin(a) * 50); p.setMatrixAt(i, M); }
    p.castShadow = true; p.frustumCulled = false; scene.add(p);
  }
  /* bridge to the mainland */
  {
    const m = new T.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.5, metalness: 0.2 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; scene.add(b); };
    box(420, 0.7, 5, 316, 1.2, 0); const pts: number[] = [];
    for (const x of [155, 235, 315, 395]) {
      for (const z of [-2.8, 2.8]) box(1, 30, 1, x, 13, z); box(1, 1, 6.6, x, 27, 0); box(1, 1, 6.6, x, 16, 0);
      for (const z of [-2.8, 2.8]) for (let i = 1; i <= 9; i++) for (const s of [-1, 1]) pts.push(x, 27, z, x + s * i * 4.2, 1.6, z);
    }
    scene.add(new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pts, 3)), new T.LineBasicMaterial({ color: 0xf3e6cf, transparent: true, opacity: 0.6 })));
    const a: number[] = []; for (let x = 106; x < 500; x += 6) a.push(x, 2.4, -2.4, x, 2.4, 2.4);
    scene.add(new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(a, 3)), lampM));
  }

  /* ---------- landmarks ---------- */
  const se = (a: number, b: number, n: number, r = 0, x = 0, z = 0): Shape => ({ a, b, n, r, x, z });
  const rho = (t: number) => 7.6 * (1 - t) ** 0.85 + 1.5 + 3.4 * T.MathUtils.smoothstep(t, 0.85, 1);
  const SHAPES: Record<string, { rib?: number; dia?: number; f: Floor[] }> = {
    hero: { rib: 3, f: [...[0, 1, 2].map(q => ({ y1: 126, sec: (t: number) => { const p = q / 3 * 2 * PI + t * 2.7, r = rho(t); return se(lerp(3.3, 0.75, t), lerp(5.4, 1.2, t), 2.6, p, Math.cos(p) * r, Math.sin(p) * r); }, seg: 32, rows: 110, cols: 46, sd: q })), { y1: 106, sec: (t: number) => se(lerp(3, 1.3, t), lerp(3, 1.3, t), 2), seg: 28, rows: 40, cols: 26, sd: 5 }] },
    sail: { rib: 2, f: [{ y1: 54, sec: t => { const w = Math.sqrt(Math.max(0.004, 1 - t ** 2.4)); return se(4.6 * w + 0.05, 2.5 * Math.sqrt(w) + 0.05, 2.4, 0.5, -1.7 * (1 - w), 0); }, seg: 40, rows: 46, cols: 34 }, { y0: 0, y1: 3, sec: () => se(4.8, 4.6, 6, 0.5), seg: 32, rows: 2, cols: 34 }] },
    twin: { rib: 8, f: [...([[-2.75, 48, 3], [2.75, 43, 5]] as const).map(([x, h, sd]) => ({ y1: h, sec: (t: number) => { const s = t > 0.86 ? 0.72 : t > 0.7 ? 0.87 : 1; return se(2.05 * s, 2.7 * s, 7, 0, x); }, seg: 36, rows: 50, cols: 26, sd })), ...[18, 31].map(y => ({ y0: y, y1: y + 2.2, sec: () => se(1.6, 0.9, 8), seg: 16, rows: 1, cols: 12, sd: 8 }))] },
    needle: { rib: 3, f: [{ y1: 40, sec: t => se(lerp(2, 0.75, Math.sqrt(t)), lerp(2, 0.75, Math.sqrt(t)), 2), seg: 20, rows: 30, cols: 8 }, { y0: 29, y1: 36, sec: t => { const r = 0.8 + 4 * Math.sin(PI * clamp(t * 0.92 + 0.06)) ** 0.7; return se(r, r, 2); }, seg: 40, rows: 12, cols: 40, sd: 4 }, { y0: 38, y1: 41, sec: t => { const r = 0.7 + 1.7 * Math.sin(PI * t) ** 0.8; return se(r, r, 2); }, seg: 28, rows: 8, cols: 20, sd: 6 }, { y0: 41, y1: 50, sec: t => se(lerp(0.4, 0.05, t), lerp(0.4, 0.05, t), 2), seg: 8, rows: 1, cols: 1 }] },
    gem: { dia: 8, f: [{ y1: 42, sec: t => { const r = 4.5 * Math.sin(PI * (0.3 + 0.7 * t)) ** 0.62 * (t > 0.995 ? 0.1 : 1) + 0.08; return se(r, r, 2); }, seg: 48, rows: 44, cols: 42 }] },
    deco: { rib: 12, f: [{ y1: 20, sec: () => se(4.5, 4.5, 14), seg: 44, rows: 16, cols: 40 }, { y0: 20, y1: 33, sec: () => se(3.5, 3.5, 14), seg: 44, rows: 10, cols: 32, sd: 2 }, { y0: 33, y1: 42, sec: () => se(2.5, 2.5, 14), seg: 44, rows: 8, cols: 22, sd: 3 }, { y0: 42, y1: 46, sec: t => se(lerp(1.8, 0.7, t), lerp(1.8, 0.7, t), 10), seg: 24, rows: 4, cols: 14, sd: 4 }, { y0: 46, y1: 52, sec: t => se(lerp(0.35, 0.04, t), lerp(0.35, 0.04, t), 2), seg: 8, rows: 1, cols: 1 }] },
    hex: { rib: 6, f: [{ y1: 46, sec: t => ({ a: lerp(5, 2.7, t ** 1.3), k: 6, r: t * 0.55 }), seg: 36, rows: 44, cols: 36 }, { y0: 46, y1: 50, sec: t => ({ a: lerp(2.7, 0.1, t), k: 6, r: 0.55 }), seg: 36, rows: 4, cols: 20 }] },
    wave: { rib: 0, f: [{ y1: 46, sec: t => { const r = 4 * (1 + 0.13 * Math.sin(t * 17)) * (1 - 0.22 * t); return se(r, r * 0.86, 3, 0.35 * Math.sin(t * 5)); }, seg: 44, rows: 92, cols: 34 }] },
    arch: { rib: 8, f: [...[-1, 1].map(q => ({ y1: 32, sec: (t: number) => se(1.45, 2.9, 9, 0, q * (3.3 - 1.5 * t * t * t)), seg: 36, rows: 30, cols: 22, sd: q + 4 })), { y0: 32, y1: 38, sec: (t: number) => se(3.3 - 0.5 * t, 2.9 - 0.4 * t, 9), seg: 36, rows: 6, cols: 32, sd: 9 }] },
    lib: { rib: 0, f: ([[4.5, 3.4, 0, 0, 0], [3.7, 4.4, 0.25, 0.4, 0], [4.6, 3, -0.15, -0.3, 0.5], [3.4, 4.2, 0.35, 0.2, -0.3], [4.1, 2.9, 0.05, -0.2, 0.1]] as const).map(([a, b, r, x, z], i) => ({ y0: i * 5, y1: i * 5 + 4.7, sec: () => se(a, b, 12, r, x, z), seg: 40, rows: 4, cols: 26, sd: i })) },
    park: { dia: 14, f: [{ y1: 7.4, sec: t => { const r = 7.4 * Math.sqrt(Math.max(0.0004, 1 - t * t)); return se(r, r, 2); }, seg: 48, rows: 14, cols: 44 }, ...[[-8.2, -7], [8, -7.6], [-7.6, 7.8], [8.4, 7], [0, -9.2]].map(([x, z], i) => ({ y1: 10 + i * 1.2, sec: (t: number) => { const r = 0.35 + 2.6 * t ** 5; return se(r, r, 2, 0, x, z); }, seg: 16, rows: 12, cols: 10, sd: i }))] },
    arena: { rib: 26, f: [{ y1: 8, sec: t => se(8.6 + 1.7 * Math.sin(t * 2), 7 + 1.5 * Math.sin(t * 2), 2.5), seg: 60, rows: 8, cols: 64, cap: 0 }, { y0: 8, y1: 9, sec: t => se(lerp(10.1, 6.4, t), lerp(8.4, 4.7, t), 2.5), seg: 60, rows: 2, cols: 64, cap: 0 }] },
  };
  const LM: Landmark[] = L.map((l, k) => {
    const s = SHAPES[l.id]!, g = new T.Group(); g.position.set(l.x, 0, l.z); scene.add(g);
    const plane = new T.Plane(new T.Vector3(0, -1, 0), 0), m = facade({ color: COLORS[l.id], rib: s.rib, dia: s.dia, side: l.id === "arena" ? T.DoubleSide : T.FrontSide });
    m.clippingPlanes = [plane]; m.clipShadows = true;
    const gu: Glow = { uH: { value: 0 }, night: U0.night, time: U0.time, sel: { value: 0 } };
    const gmat = new T.ShaderMaterial({
      uniforms: gu, transparent: true, depthWrite: false,
      vertexShader: "varying vec3 w,n,v;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normal;v=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader: "varying vec3 w,n,v;uniform float uH,time,sel;void main(){if(w.y<uH)discard;float f=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),2.),q=w.y/2.5,a=abs(fract(q)-.5),l=smoothstep(.5-.05-fwidth(q),.5,a);gl_FragColor=vec4(1.15,.72,.28,clamp((f*.55+l*.5+.07)*(.45+.75*sel),0.,.85));}",
    });
    const parts = s.f.map(f => { const geo = loft({ sd: k * 3 + 1, ...f }); const a = new T.Mesh(geo, m); a.castShadow = a.receiveShadow = true; a.userData.k = k; const b = new T.Mesh(geo, gmat); b.userData.k = k; g.add(a, b); return { a, b }; });
    if (l.id === "arena") { const p = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshStandardMaterial({ color: 0x3f9a48, roughness: 0.9, emissive: 0x2f7a38, emissiveIntensity: 0.5 })); p.rotation.x = -PI / 2; p.scale.set(8.4, 6.8, 1); p.position.y = 0.15; g.add(p); }
    /* construction deck + crane */
    const deck = new T.Group(), steel = new T.MeshStandardMaterial({ color: 0xf5a83c, roughness: 0.5 });
    const bx = (w: number, h: number, d: number, x: number, y: number, z: number) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), steel); b.position.set(x, y, z); b.castShadow = true; deck.add(b); };
    bx(0.35, 8, 0.35, 0, 4, 0); bx(8, 0.3, 0.3, 2.2, 8, 0); bx(1.1, 0.8, 0.8, -1.6, 7.7, 0); bx(0.08, 3.6, 0.08, 5, 6.2, 0); bx(0.9, 0.5, 0.9, 5, 4.3, 0); g.add(deck);
    const slab = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: 0x8d8378, roughness: 0.9, side: T.DoubleSide })); slab.receiveShadow = true; g.add(slab);
    /* upgrades: hanging gardens and crown */
    const hero = k === 0, e = l.pad - 1, tr: number[][] = [];
    for (let i = 0; i < (l.big ? 46 : 26); i++) { const a = i / (l.big ? 46 : 26) * 2 * PI, c = Math.cos(a), d = Math.sin(a), q = e * (l.big ? 0.86 : 0.93); tr.push([c * q, d * q, 0.55 + rnd() * 0.35]); }
    const gard = new T.Group(); trees(tr, gard);
    for (const f of s.f) {
      const t = f.y1 < l.height - 8 && f.y1 > 4 ? 1 : 0;
      if (t && !l.big && !hero) { const q = f.sec(1); trees(Array.from({ length: 12 }, (_, i) => { const p = pt({ ...q, a: q.a * 0.93, b: (q.b ?? q.a) * 0.93 }, i / 12 * 2 * PI + 0.2); return [p[0], p[1], 0.42, f.y1]; }), gard); }
    }
    const rg = new T.Mesh(new T.RingGeometry(e + 0.35, e + 0.65, 72), new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.25, 0.4) })); rg.rotation.x = -PI / 2; rg.position.y = hero ? 1.3 : 0.14; gard.add(rg); g.add(gard);
    const crown = new T.Group(), cr = hero ? 8 : l.big ? 7 : 3.4;
    const halo = [0, 1].map(i => { const h = new T.Mesh(new T.TorusGeometry(cr * (1 - 0.3 * i), 0.11, 8, 64), new T.MeshBasicMaterial({ color: new T.Color(2.8, 1.7, 0.6) })); h.rotation.x = PI / 2; h.position.y = l.height - (l.big ? -2.5 : hero ? 14 : 6) + i * (hero ? 5 : 2.2); crown.add(h); return h; });
    const bm = new T.Mesh(new T.CylinderGeometry(cr * 1.1, 0.5, 70, 32, 1, true).translate(0, 35, 0), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { night: U0.night },
      vertexShader: "varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}",
      fragmentShader: "varying vec2 u;varying vec3 n,v;uniform float night;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.72,.36)*pow(clamp(1.-u.y,0.,1.),1.8)*f*.2*night,1.);}",
    }));
    bm.position.y = l.height - 1; if (hero) bm.scale.set(0.8, 1.5, 0.8); crown.add(bm); g.add(crown);
    let orb: T.Mesh | undefined;
    if (hero) {
      const w = new T.MeshStandardMaterial({ color: 0xfaf5ea, roughness: 0.35, metalness: 0.2, clippingPlanes: [plane] }), gl = new T.MeshBasicMaterial({ color: new T.Color(2, 1.15, 0.38), clippingPlanes: [plane] });
      for (let i = 1; i < 5; i++) {
        const t = i / 5, y = t * l.height * 0.96, r = rho(t) + lerp(3.3, 0.75, t);
        const d = new T.Mesh(new T.CylinderGeometry(r + 1.3, r + 0.7, 0.8, 64), w); d.position.y = y; d.castShadow = true;
        const o = new T.Mesh(new T.TorusGeometry(r + 1.35, 0.2, 8, 96), gl); o.rotation.x = PI / 2; o.position.y = y + 0.1; g.add(d, o);
        const q = new T.Group(); q.position.y = y; trees(Array.from({ length: 14 }, (_, j) => { const a = j / 14 * 2 * PI; return [Math.cos(a) * (r + 0.5), Math.sin(a) * (r + 0.5), 0.55, 0.35]; }), q); gard.add(q);
      }
      orb = new T.Mesh(new T.SphereGeometry(2.3, 32, 20), new T.MeshBasicMaterial({ color: new T.Color(3.2, 2, 0.8) })); orb.position.y = 119; g.add(orb);
    }
    return { k, g, plane, m, u: m.userData.u as FacadeUniforms, gu, parts, deck, slab, gard, crown, halo, orb, cur: 0, trim: 0, t2: 0, t3: 0 };
  });
  function slab(l: Landmark, h: number) {
    const P: number[] = [];
    for (const f of SHAPES[L[l.k]!.id]!.f) {
      const y0 = f.y0 || 0; if (h <= y0 + 0.05 || h >= f.y1 - 0.05 || f.cap === 0) continue;
      const q = f.sec((h - y0) / (f.y1 - y0)), n = 28, c = [q.x || 0, h - 0.06, q.z || 0];
      for (let i = 0; i < n; i++) { const a = pt(q, (i + 1) / n * 2 * PI), b = pt(q, i / n * 2 * PI); P.push(...c, a[0], h - 0.06, a[1], b[0], h - 0.06, b[1]); }
    }
    l.slab.geometry.dispose(); l.slab.geometry = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(P, 3)); l.slab.geometry.computeVertexNormals();
  }
  function setMarks(dt: number) {
    let mv = false;
    LM.forEach((l, k) => {
      const b = L[k]!, p = S.p[k]!, e = dt < 0 ? 1 : 1 - Math.exp(-dt * 3.2), to = p.s >= b.need ? b.height + 1 : p.s / b.need * b.height * 0.95;
      const near = (a: number, c: number) => Math.abs(a - c) < 0.02 ? c : lerp(a, c, e);
      if (l.cur !== to) { l.cur = near(l.cur, to); mv = true; slab(l, l.cur); }
      l.trim = near(l.trim, p.u > 0 ? 1 : 0); const o2 = l.t2, o3 = l.t3; l.t2 = near(l.t2, p.u > 1 ? 1 : 0); l.t3 = near(l.t3, p.u > 2 ? 1 : 0); if (o2 !== l.t2 || o3 !== l.t3) mv = true;
      l.plane.constant = l.cur; l.gu.uH.value = l.cur; l.gu.sel.value = k === S.sel ? 1 : k ? 0 : 0.35; if (l.orb) l.orb.visible = l.cur >= b.height; l.u.trim.value = l.trim;
      l.parts.forEach(q => { q.a.visible = l.cur > 0.05; q.b.visible = l.cur < b.height && (k === S.sel || p.s > 0 || !k); });
      l.deck.visible = p.s > 0 && p.s < b.need;
      l.deck.position.set(b.big ? 9.6 : k ? 3.2 : 0, l.cur * (b.big || b.id === "needle" ? 0 : 1), b.big ? 9.6 : k ? 2.6 : 0);
      if (b.id === "needle") l.deck.position.set(4, 0, 3.6);
      l.deck.scale.setScalar(k ? b.big ? 1.4 : 1 : 1.8);
      l.gard.visible = l.t2 > 0.02; l.gard.scale.set(1, Math.max(0.01, l.t2), 1);
      l.crown.visible = l.t3 > 0.02; l.crown.scale.set(l.t3 || 0.01, Math.max(0.01, l.t3), l.t3 || 0.01);
    });
    return mv;
  }
  /* selection ring */
  const ring = new T.Mesh(new T.RingGeometry(0.93, 1, 64), new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.5, 0.45), transparent: true, depthWrite: false }));
  ring.rotation.x = -PI / 2; ring.position.y = 0.2; scene.add(ring);

  /* ---------- light, bloom ---------- */
  function applyTod() {
    const t = TODS[S.tod as TimeOfDay];
    skyU.top.value.set(t.top); skyU.mid.value.set(t.mid); skyU.hor.value.set(t.hor); skyU.sun.value.set(t.sun[0], t.sun[1], t.sun[2]); skyU.sc.value.set(t.sc); seaU.sea.value.set(t.sea); U0.night.value = t.night;
    sun.color.set(t.sc); sun.intensity = t.si; sun.position.set(t.sun[0], t.sun[1], t.sun[2]).normalize().multiplyScalar(200); if (S.tod === 1) sun.position.set(-150, 95, 70);
    fog.color.set(t.hor); lampM.opacity = t.night; lampM.visible = t.night > 0; carP.material.opacity = t.night * 0.9; carP.visible = t.night > 0; gm.emissiveIntensity = t.night * 0.8;
    const rt = pm.fromScene(envScene, 0, 0.1, 200); envRT?.dispose(); envRT = rt; scene.environment = rt.texture;
    for (const m of [fm, ...LM.map(l => l.m)]) m.envMapIntensity = t.amb * 1.25;
    gm.envMapIntensity = t.amb * 0.7; treeM.envMapIntensity = t.amb * 0.8; post.uniforms.ex!.value = t.exp; G.shadowMap.needsUpdate = true; dirty = true;
  }
  const RT = (o: T.RenderTargetOptions = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o });
  const main = RT({ samples: 4 }), b1 = RT(), b2 = RT(), b3 = RT(), b4 = RT(), targets = [main, b1, b2, b3, b4];
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene().add(quad), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const sm = (f: string, u: Record<string, T.IUniform>) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: "varying vec2 u;" + f, uniforms: u, depthTest: false, depthWrite: false });
  const bright = sm("uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);c+=min(texture2D(t,u+o*p).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}", { t: { value: null }, p: { value: new T.Vector2() } });
  const blur = sm("uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+p*1.385).rgb+texture2D(t,u-p*1.385).rgb)*.316;c+=(texture2D(t,u+p*3.231).rgb+texture2D(t,u-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}", { t: { value: null }, p: { value: new T.Vector2() } });
  const post = sm("uniform sampler2D t,a,b;uniform float ex,bl;vec3 A(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec3 c=texture2D(t,u).rgb+(texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.6)*bl;c=A(c*ex*.86);c=pow(c,vec3(1./2.2));vec2 q=u-.5;c*=1.-dot(q,q)*.42;gl_FragColor=vec4(c,1.);}", { t: { value: null }, a: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: Q0.bloom ? 1 : 0 } });
  const pass = (m: T.ShaderMaterial, o: T.WebGLRenderTarget | null) => { quad.material = m; G.setRenderTarget(o); G.render(qs, qc); };
  function draw() {
    G.setRenderTarget(main); G.render(scene, cam);
    if (Q0.bloom) {
      bright.uniforms.t!.value = main.texture; bright.uniforms.p!.value.set(1 / main.width, 1 / main.height); pass(bright, b1);
      const bl = (a: T.WebGLRenderTarget, b: T.WebGLRenderTarget, n: number) => { for (let i = 0; i < n; i++) { blur.uniforms.t!.value = a.texture; blur.uniforms.p!.value.set((1 + i) / a.width, 0); pass(blur, b); blur.uniforms.t!.value = b.texture; blur.uniforms.p!.value.set(0, (1 + i) / a.height); pass(blur, a); } };
      bl(b1, b2, 1); blur.uniforms.t!.value = b1.texture; blur.uniforms.p!.value.set(1 / b1.width, 0); pass(blur, b3); bl(b3, b4, 2);
    }
    post.uniforms.t!.value = main.texture; post.uniforms.a!.value = b1.texture; post.uniforms.b!.value = b3.texture; pass(post, null);
  }

  /* ---------- camera ---------- */
  const HOME = { a: 0.42, e: 0.2, d: 318, x: 0, y: 50, z: 0 };
  const C = { ...HOME, fit: 1 }, G2 = { ...HOME }, VO = { x: 0, y: 0, tx: 0, ty: 0 };
  let W = 1, H = 1, dpr = Math.min(window.devicePixelRatio || 1, Q0.maxDpr), idle = 0, hov = -1, mouse: PointerEvent | null = null;
  let touring = false, pulse: { k: number; t: number } | null = null, dirty = true, alive = true;
  const side = options.dir === "rtl" ? 1 : -1;
  function size() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    G.setPixelRatio(dpr); G.setSize(W, H, false);
    const w = W * dpr | 0, h = H * dpr | 0; main.setSize(w, h);
    for (const b of [b1, b2]) b.setSize(w >> 2 || 1, h >> 2 || 1); for (const b of [b3, b4]) b.setSize(w >> 3 || 1, h >> 3 || 1);
    cam.aspect = W / H; frame(); dirty = true;
  }
  function frame() {
    const on = S.sel >= 0, nar = W <= 620, top = canvas.getBoundingClientRect().top;
    const intro = overlay.intro(), card = overlay.card();
    VO.tx = on && !nar ? side * Math.min(175, W * 0.2) : 0;
    VO.ty = touring && intro ? (H + top - intro.getBoundingClientRect().top) * 0.42 : nar ? (on && card ? (H + top - card.getBoundingClientRect().top) * 0.46 : 50) : 36;
    C.fit = clamp(1.45 / (W / H), 1, nar ? 1.75 : 1.4); fog.near = 270 * C.fit; fog.far = 900 * C.fit;
  }
  function home() { const t = C.a - HOME.a; Object.assign(G2, HOME, { a: HOME.a + Math.round(t / 2 / PI) * 2 * PI }); }
  function select(k: number) {
    S.sel = k; frame(); dirty = true; if (k < 0) { home(); return; }
    const l = L[k]!; pulse = { k, t: 0 }; G2.x = l.x * 0.92; G2.z = l.z * 0.92; G2.y = k ? Math.max(8, l.height * 0.45) : 58;
    G2.d = k ? clamp(l.height * 2.1 + (l.big ? 70 : 42), 90, 170) : 285; G2.e = k ? 0.24 : 0.16;
    if (k) { let a = Math.atan2(l.x, l.z) + 0.45; while (a - C.a > PI) a -= 2 * PI; while (a - C.a < -PI) a += 2 * PI; G2.a = a; }
    idle = 0;
  }

  /* ---------- intro effects (the copy lives in React) ---------- */
  let grow: ReturnType<typeof setInterval> | undefined;
  const all = (full: boolean, u: number) => S.p.forEach((p, k) => { p.s = full ? L[k]!.need : 0; p.u = u; });
  const timers = new Set<ReturnType<typeof setTimeout>>();
  function light(t: number, then?: () => void) {
    overlay.fade.dataset.on = "true";
    const id = setTimeout(() => { timers.delete(id); if (!alive) return; S.tod = t; applyTod(); then?.(); overlay.fade.dataset.on = "false"; }, calm() ? 0 : 450);
    timers.add(id);
  }
  function startGrow() {
    clearInterval(grow); all(false, 0); if (calm()) { all(true, 0); return; }
    const t0 = performance.now();
    grow = setInterval(() => {
      const t = (performance.now() - t0) / 5200;
      S.p.forEach((p, k) => { p.s = Math.round(L[k]!.need * (k ? clamp((t - (k - 1) * 0.055) / 0.36) : clamp((t - 0.15) / 0.85))); });
      if (t >= 1) clearInterval(grow);
    }, 60);
  }
  const restore = () => S.p.forEach((p, k) => Object.assign(p, real[k]));

  /* ---------- input ---------- */
  const ptr = new Map<number, [number, number]>(); let moved = 0, pinch = 0;
  const ray = new T.Raycaster();
  const hits = L.map((l, k) => { const m = new T.Mesh(new T.CylinderGeometry(k ? l.big ? 11 : 5.5 : 9, k ? l.big ? 11 : 5.5 : 13, l.height, 12)); m.position.set(l.x, l.height / 2, l.z); m.updateMatrixWorld(); m.userData.k = k; return m; });
  const nv = new T.Vector2();
  function pick(e: { clientX: number; clientY: number }) {
    const r = canvas.getBoundingClientRect(); nv.set((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2);
    ray.setFromCamera(nv, cam); const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.k as number : -1;
  }
  const onDown = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; idle = 0; };
  const onMove = (e: PointerEvent) => {
    mouse = e.pointerType === "mouse" ? e : null; const o = ptr.get(e.pointerId); if (!o) { if (mouse) dirty = true; return; }
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); idle = 0;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()] as [[number, number], [number, number]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) G2.d = clamp(G2.d * pinch / d, 60, 420); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy); G2.a -= dx * 0.006; G2.e = clamp(G2.e + dy * 0.004, 0.06, 1.25);
  };
  const onLeave = () => { mouse = null; };
  const onUp = (e: PointerEvent) => {
    if (!touring && ptr.has(e.pointerId) && moved < 6 && e.type === "pointerup") { const k = pick(e); if (k >= 0 || S.sel >= 0) options.onPick(k); }
    ptr.delete(e.pointerId); pinch = 0;
  };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); G2.d = clamp(G2.d * Math.exp(e.deltaY * 0.0011), 60, 420); idle = 0; };
  const onKey = (e: KeyboardEvent) => {
    const m = ({ ArrowLeft: ["a", -0.15], ArrowRight: ["a", 0.15], ArrowUp: ["e", 0.08], ArrowDown: ["e", -0.08], "+": ["d", -15], "=": ["d", -15], "-": ["d", 15] } as Record<string, ["a" | "e" | "d", number]>)[e.key];
    if (!m) return; e.preventDefault(); G2[m[0]] += m[1]; G2.e = clamp(G2.e, 0.06, 1.25); G2.d = clamp(G2.d, 60, 420); idle = 0;
  };
  const onLost = (e: Event) => { e.preventDefault(); stop(); options.onFailure(); };
  canvas.addEventListener("pointerdown", onDown); canvas.addEventListener("pointermove", onMove); canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointerup", onUp); canvas.addEventListener("pointercancel", onUp); canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKey); canvas.addEventListener("webglcontextlost", onLost);
  const ro = new ResizeObserver(() => size()); ro.observe(canvas);

  /* ---------- loop: paused when the tab is hidden or the city is off the screen; still frames only when calm ---------- */
  let last = 0, slow = 0, cnt = 0, raf = 0;
  const watch = createSlowWatch(() => options.onSlow?.());
  const tv = new T.Vector3(), lastCam = new T.Vector3(), lastView = [0, 0];
  const scr = (k: number, y: number) => { tv.set(L[k]!.x, y, L[k]!.z).project(cam); return [(tv.x + 1) / 2 * W, (1 - tv.y) / 2 * H] as const; };
  function step(dt: number) {
    const still = calm();
    idle += dt; if (!still && idle > 3 && !ptr.size) G2.a += dt * 0.03; U0.time.value += still ? 0 : dt;
    const e = dt < 0 || still ? 1 : 1 - Math.exp(-dt * (ptr.size ? 9 : 2.6));
    for (const k of ["a", "e", "d", "x", "y", "z"] as const) C[k] = lerp(C[k], G2[k], e);
    VO.x = lerp(VO.x, VO.tx, e); VO.y = lerp(VO.y, VO.ty, e);
    cam.setViewOffset(W, H, VO.x, VO.y, W, H);
    const d = C.d * C.fit; cam.position.set(C.x + Math.sin(C.a) * Math.cos(C.e) * d, Math.max(2, C.y + Math.sin(C.e) * d), C.z + Math.cos(C.a) * Math.cos(C.e) * d);
    cam.lookAt(C.x, C.y, C.z); cam.updateMatrixWorld();
    const dm = still ? -1 : dt, m1 = setCity(dm), m2 = setMarks(dm); if (m1 || m2) { G.shadowMap.needsUpdate = true; dirty = true; }
    drive(still ? 0 : Math.max(dt, 0));
    if (pulse) {
      pulse.t += Math.max(dt, 0) / 1.5; const l = LM[pulse.k]!, k = pulse.t;
      l.u.pulse.value = still || k >= 1 ? -99 : lerp(-6, L[pulse.k]!.height + 14, k * k * (3 - 2 * k)); if (k >= 1) pulse = null; dirty = true;
    }
    for (const l of LM) if (!pulse || l !== LM[pulse.k]!) l.u.pulse.value = -99;
    ring.visible = S.sel >= 0; const sk = Math.max(0, S.sel), l = L[sk]!, q = pulse && !still ? 1 - (1 - clamp(pulse.t * 1.6)) ** 3 : 1;
    ring.position.set(l.x, S.sel ? 0.22 : 0.6, l.z); ring.scale.setScalar(l.pad * (S.sel ? 1.12 : 1.95) * lerp(0.2, 1, q));
    if (!still) LM.forEach(m => m.halo.forEach((h, i) => { h.rotation.y = 0.16 * (i ? 1 : -1) * Math.sin(U0.time.value * 0.8 + i); }));
    if (mouse && !ptr.size && !touring) { hov = pick(mouse); canvas.style.cursor = hov >= 0 ? "pointer" : ""; } else if (!mouse) hov = -1;
    const show = hov >= 0 && hov !== S.sel ? hov : S.sel < 0 && !touring ? 0 : -1, tip = overlay.tip; tip.hidden = show < 0;
    if (show >= 0) {
      const P = S.p[show]!, [x, y] = scr(show, L[show]!.height + 4);
      if (tip.dataset.k !== show + "." + P.s) { tip.dataset.k = show + "." + P.s; const [name, count] = overlay.tipText(show, P.s); tip.textContent = name + " · "; const b = document.createElement("b"); b.textContent = count; tip.append(b); }
      const tw = tip.offsetWidth, hi = y < 130;
      const left = clamp(hi ? (side > 0 ? x - tw - 34 : x + 34) : x - tw / 2, 8, W - tw - 8);
      tip.style.transform = `translate(${left}px,${clearOfPill(left, clamp(y - 34, W > 620 ? 84 : 96, H - 120), tw, tip.offsetHeight, overlay.pill())}px)`;
    }
    const ld = overlay.lead, card = overlay.card(), on = S.sel >= 0 && W > 620 && !!card; ld.toggleAttribute("hidden", !on);
    if (on && card) {
      const top = canvas.getBoundingClientRect(), [x, y] = scr(sk, l.height * 0.72), c = card.getBoundingClientRect();
      const X = (side > 0 ? c.left - 2 : c.right + 2) - top.left, Y = c.top - top.top + 44, mx = (x + X) / 2;
      ld.firstElementChild!.setAttribute("d", `M${x} ${y}L${mx} ${y}L${mx + (X - mx) * 0.35} ${Y}L${X} ${Y}`);
      ld.lastElementChild!.setAttribute("cx", String(x)); ld.lastElementChild!.setAttribute("cy", String(y));
    }
    // A calm (reduced-motion) scene only redraws when something actually changed.
    const camMoved = lastCam.distanceToSquared(cam.position) > 1e-6 || lastView[0] !== VO.x || lastView[1] !== VO.y;
    lastCam.copy(cam.position); lastView[0] = VO.x; lastView[1] = VO.y;
    if (!still || dirty || camMoved || grow) { draw(); dirty = false; }
  }
  let waited = 0;
  function loop(t: number) {
    raf = requestAnimationFrame(loop);
    const raw = (t - last) / 1000; last = t; waited += raw; watch.frame(raw, dpr <= 0.7);
    // Slow drifting needs fewer pictures than a camera somebody moves (`idle` starts again with every touch).
    const resting = Q0.calmFps > 0 && idle > 3 && !ptr.size && !pulse && !grow;
    if (!resting || waited > 0.9 / Q0.calmFps) { step(Math.min(waited, 0.08)); waited = 0; }
    if (raw < 0.5) { slow += raw; if (++cnt === 50) { if (slow / 50 > 0.036 && dpr > 0.7) { dpr = Math.max(0.7, dpr * 0.8); size(); } cnt = slow = 0; } }
  }
  let prepared = false, onScreen = true;
  function start() { if (raf || !alive || !prepared || !onScreen || document.hidden) return; watch.reset(); raf = requestAnimationFrame(t => { last = t; loop(t); }); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  const onVisible = () => { if (document.hidden) stop(); else { dirty = true; start(); } };
  document.addEventListener("visibilitychange", onVisible);
  const io = new IntersectionObserver(e => { onScreen = e.at(-1)!.isIntersecting; if (onScreen) { dirty = true; start(); } else stop(); }); io.observe(canvas);

  delete overlay.tip.dataset.k; // The label outlives a scene: rewrite it, the language may have changed.
  /** Compiling every shader inside the first draw froze the page for seconds: ask for them first, draw when they are done. */
  async function prepare() {
    const gl = G.getContext() as WebGL2RenderingContext;
    /** Lets the graphics card finish what it was given, without making the page wait for it. */
    const settle = async () => {
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      for (let i = 0; done && alive && i < 300 && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await new Promise(next => setTimeout(next, 16));
      gl.deleteSync(done);
    };
    const reflect = pm as unknown as { _setSize?(n: number): void; _allocateTargets?(): T.WebGLRenderTarget; _ggxMaterial?: T.Material };
    size(); G.setRenderTarget(main);
    const wait = [G.compileAsync(envScene, cam)], spare = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(new Array(9).fill(0), 3)); // positions only, like its own meshes
    // The reflection filter is private to three.js. If a later version renames it, it simply compiles at first use.
    if (reflect._setSize && reflect._allocateTargets) { reflect._setSize(256); reflect._allocateTargets().dispose(); if (reflect._ggxMaterial) wait.push(G.compileAsync(new T.Mesh(spare, reflect._ggxMaterial), cam)); }
    await Promise.all(wait); if (!alive) return;
    applyTod(); setCity(-1); setMarks(-1); textures.forEach(t => G.initTexture(t));
    G.setRenderTarget(main); const parts = [G.compileAsync(scene, cam)];
    for (const m of [bright, blur]) parts.push(G.compileAsync(new T.Mesh(quad.geometry, m), qc));
    G.setRenderTarget(null); parts.push(G.compileAsync(new T.Mesh(quad.geometry, post), qc));
    await Promise.all(parts); await settle(); spare.dispose(); if (!alive) return;
    prepared = true; dirty = true; step(-1); start();
  }
  const ready = prepare();

  return {
    ready,
    setProgress(p, pulseAt) {
      real = p.floors.map((s, k) => ({ s, u: p.upgrades[k] ?? 0 }));
      if (!touring) restore();
      if (pulseAt !== undefined && pulseAt >= 0) pulse = { k: pulseAt, t: 0 };
      dirty = true;
    },
    select,
    setTod(t, fade = true) { if (touring || t === S.tod) return; if (fade) light(t); else { S.tod = t; applyTod(); } },
    tour(i, clockTod) {
      clearInterval(grow);
      if (!touring) { touring = true; if (S.sel >= 0) { S.sel = -1; } }
      if (i === 0) { home(); G2.a = C.a + 0.9; startGrow(); }
      if (i === 1) { all(true, 0); pulse = { k: 0, t: 0 }; G2.a = C.a + 1; G2.d = 235; G2.y = 60; G2.e = 0.1; }
      if (i === 2) light(TOUR_SKY[2]!, () => { all(true, UPGRADE_COUNT); home(); G2.a = C.a + 0.8; G2.d = 290; });
      if (i === 3) light(clockTod, () => { restore(); home(); G2.a = C.a + 0.5; });
      frame(); dirty = true;
    },
    endTour(clockTod) {
      clearInterval(grow); grow = undefined; restore(); touring = false;
      if (S.tod !== clockTod) light(clockTod);
      home(); frame(); dirty = true;
    },
    refit() { frame(); dirty = true; },
    stats: () => ({ calls: G.info.render.calls, triangles: G.info.render.triangles, dpr }),
    dispose() {
      alive = false; stop(); clearInterval(grow); timers.forEach(clearTimeout); timers.clear(); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointermove", onMove); canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerup", onUp); canvas.removeEventListener("pointercancel", onUp); canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKey); canvas.removeEventListener("webglcontextlost", onLost);
      const seen = new Set<unknown>();
      const free = (o: T.Object3D) => o.traverse(n => {
        const mesh = n as T.Mesh;
        if (mesh.geometry && !seen.has(mesh.geometry)) { seen.add(mesh.geometry); mesh.geometry.dispose(); }
        const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        for (const m of mats) if (!seen.has(m)) { seen.add(m); m.dispose(); }
        if ((n as T.InstancedMesh).isInstancedMesh) (n as T.InstancedMesh).dispose();
      });
      free(scene); free(envScene); free(qs); hits.forEach(h => h.geometry.dispose());
      for (const m of [bright, blur, post]) m.dispose();
      textures.forEach(t => t.dispose()); targets.forEach(t => t.dispose()); envRT?.dispose(); pm.dispose();
      G.dispose();
    },
  };
}

