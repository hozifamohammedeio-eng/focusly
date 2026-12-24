import { FRAGMENT, VERTEX } from "./shader";
import { noteGpu } from "@/features/performance/device";
import type { LightValues, LiquidValues, Vec3 } from "./palette";

/** Everything the shader needs for one picture of the drop. Names follow the uniforms in shader.ts. */
export type DropState = {
  L: number; C: number; W: number; S: number; N: number;
  vx: number; vy: number; kx: number; ky: number; yaw: number; pit: number;
  /** Face: eye opening, smile, focus, gaze. */
  o: number; m: number; q: number; ex: number; ey: number;
};
export type Colours = { bg: Vec3; key: Vec3; liquid: LiquidValues };

type Program = { program: WebGLProgram; shaders: WebGLShader[]; at: Record<string, WebGLUniformLocation | null> | null; bad: boolean };
const UNIFORMS = ["R", "Y", "K", "T", "L", "C", "W", "S", "N", "G", "V", "BG", "KEY", "E", "B", "Q", "A1", "A2", "AB"] as const;
const SNAP_SIZE = 320;

/** The WebGL side of one drop: two small programs (drop, crystal) on one canvas. No library. */
export class DropRenderer {
  private readonly gl: WebGLRenderingContext;
  private readonly parallel: KHR_parallel_shader_compile | null;
  private readonly buffer: WebGLBuffer | null;
  private readonly drop: Program;
  private crystal: Program | null = null;

  private constructor(readonly canvas: HTMLCanvasElement, gl: WebGLRenderingContext, private readonly face: boolean) {
    this.gl = gl;
    noteGpu(gl);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.drop = this.make(false);
  }

  /** null when WebGL is missing. The program itself is checked by `usable`, without blocking the page. */
  static create(canvas: HTMLCanvasElement, face: boolean): DropRenderer | null {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    return gl ? new DropRenderer(canvas, gl, face) : null;
  }

  private make(crystal: boolean): Program {
    const { gl } = this, program = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, `#define CR ${crystal ? 1 : 0}\n${FRAGMENT}`]] as const).map(([kind, source]) => {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      return shader;
    });
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    return { program, shaders, at: null, bad: false };
  }

  /** The program once the driver has finished with it; null while it compiles or if it failed. */
  private ready(kit: Program | null): Program | null {
    const { gl } = this;
    if (!kit || kit.bad) return null;
    if (kit.at) return kit;
    if (this.parallel && !gl.getProgramParameter(kit.program, this.parallel.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(kit.program, gl.LINK_STATUS)) { kit.bad = true; return null; }
    kit.at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(kit.program, name)]));
    return kit;
  }

  /** "wait" while the driver compiles in the background, so the first paint is never blocked. */
  get status(): "ready" | "wait" | "failed" {
    if (this.gl.isContextLost()) return "failed";
    return this.ready(this.drop) ? "ready" : this.drop.bad ? "failed" : "wait";
  }

  /** The phone took the graphics memory back, for example while the app was in the background. */
  get lost() { return this.gl.isContextLost(); }

  /** The crystal is prepared on request, off to the side: never during the first paint. */
  prepareCrystal() { this.crystal ??= this.make(true); }
  get crystalReady() { return this.ready(this.crystal) !== null; }

  paint(size: number, time: number, u: DropState, colours: Colours) {
    const { gl, face } = this, kit = (u.C > 0.004 && this.ready(this.crystal)) || this.ready(this.drop);
    if (!kit?.at) return;
    const at = kit.at, speed = Math.hypot(u.vx, u.vy);
    if (this.canvas.width !== size) this.canvas.width = this.canvas.height = size;
    gl.useProgram(kit.program);
    gl.viewport(0, 0, size, size);
    gl.uniform2f(at.R!, size, size); gl.uniform2f(at.Y!, u.yaw, u.pit); gl.uniform2f(at.K!, u.kx, u.ky); gl.uniform1f(at.T!, time);
    for (const name of ["L", "C", "W", "S", "N"] as const) gl.uniform1f(at[name]!, u[name]);
    gl.uniform1f(at.G!, face ? 0.7 : 1); gl.uniform1f(at.B!, face ? 1 : 0); gl.uniform1f(at.Q!, u.q);
    gl.uniform4f(at.E!, u.o, u.m, u.ex, u.ey);
    gl.uniform3f(at.V!, speed > 0.001 ? u.vx / speed : 0, speed > 0.001 ? u.vy / speed : 0, speed);
    gl.uniform3fv(at.BG!, colours.bg); gl.uniform3fv(at.KEY!, colours.key);
    for (const name of ["A1", "A2", "AB"] as const) gl.uniform3fv(at[name]!, colours.liquid[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** A still picture of the same glass, for small pieces such as badges. The caller repaints the live drop afterwards. */
  snap(level: number, crystal: boolean, light: LightValues, liquid: LiquidValues, spin: number): string {
    this.paint(SNAP_SIZE, 2 + level * 5, {
      L: level, C: crystal ? 1 : 0, W: 0.5, S: 0, N: light.N, vx: 0, vy: 0, kx: 0.05, ky: 0.04,
      yaw: 0.1 + level * 0.9 + spin * 0.27, pit: 0.17, o: 1, m: 0, q: 0, ex: 0, ey: 0,
    }, { bg: light.BG, key: light.KEY, liquid });
    return this.canvas.toDataURL();
  }

  dispose() {
    const { gl } = this;
    for (const kit of [this.drop, this.crystal]) if (kit) { kit.shaders.forEach((shader) => gl.deleteShader(shader)); gl.deleteProgram(kit.program); }
    gl.deleteBuffer(this.buffer);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
