/**
 * Shader field: the WebGL 1 plumbing shared by full-bleed shader backgrounds (Eclipse).
 * Ported from AshlarUI (packages/ui/src/lib/shader-field.ts).
 */

export type ShaderUniforms = Record<string, number | number[]>;

export type ShaderFieldOptions = {
  canvas: HTMLCanvasElement;
  /** The element whose box the pointer is measured against, and whose visibility starts rendering. */
  host: HTMLElement;
  fragment: string;
  /** Current uniforms. Return a new object when they change; it is only re-uploaded then. */
  uniforms: () => ShaderUniforms;
  /** Clock multiplier; 0 holds a still frame. */
  speed: () => number;
  paused: () => boolean;
  /** Ease uPointer towards a mouse or pen over the host. Touch never moves it. */
  pointer: () => boolean;
  /** Most device pixels to draw; past it the field renders smaller and stretches. Default 1.2M. */
  maxPixels?: () => number | undefined;
};

export type ShaderField = { invalidate: () => void; dispose: () => void };

const VERTEX = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createRenderer(o: ShaderFieldOptions, isStill: () => boolean) {
  const gl = o.canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, o.fragment);
  const program = gl.createProgram();
  const disposeProgram = () => {
    if (program) gl.deleteProgram(program);
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
  };
  if (!vertex || !fragment || !program) {
    disposeProgram();
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    disposeProgram();
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };
  const upload = (name: string, value: number | number[]) => {
    const loc = at(name);
    if (loc == null) return;
    if (typeof value === "number") gl.uniform1f(loc, value);
    else if (value.length === 2) gl.uniform2fv(loc, value);
    else if (value.length === 4) gl.uniform4fv(loc, value);
    else gl.uniform3fv(loc, value);
  };

  let visible = false;
  let dirty = true;
  let sizeDirty = true;
  let frame = 0;
  let time = 0;
  let lastPaint = 0;
  let uploaded: ShaderUniforms | undefined;
  const target = [0.5, 0.5];
  const eased = [0.5, 0.5];

  const easing = () => Math.abs(target[0]! - eased[0]!) + Math.abs(target[1]! - eased[1]!) > 0.001;
  const moving = () => !isStill() && o.speed() > 0;
  const schedule = () => {
    if (!frame && visible && (dirty || moving() || easing())) frame = requestAnimationFrame(render);
  };
  const invalidate = () => {
    dirty = true;
    schedule();
  };
  const resize = () => {
    const w = o.canvas.clientWidth;
    const h = o.canvas.clientHeight;
    const budget = o.maxPixels?.() ?? 1_200_000;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      1.5,
      Math.sqrt(budget / Math.max(1, w * h)),
    );
    o.canvas.width = Math.max(1, Math.floor(w * ratio));
    o.canvas.height = Math.max(1, Math.floor(h * ratio));
    gl.viewport(0, 0, o.canvas.width, o.canvas.height);
    upload("uResolution", [o.canvas.width, o.canvas.height]);
    sizeDirty = false;
  };
  const render = (now: number) => {
    frame = 0;
    if (!visible) return;
    if (dirty || now - lastPaint >= 1000 / 30 - 1) {
      const dt = lastPaint ? Math.min((now - lastPaint) / 1000, 0.1) : 0;
      if (moving()) time += dt * o.speed();
      const k = isStill() ? 1 : 1 - Math.exp(-dt * 2.4);
      eased[0]! += (target[0]! - eased[0]!) * k;
      eased[1]! += (target[1]! - eased[1]!) * k;
      if (sizeDirty) resize();
      const current = o.uniforms();
      if (uploaded !== current) {
        for (const [name, value] of Object.entries(current)) upload(name, value);
        uploaded = current;
      }
      upload("uTime", time);
      upload("uPointer", eased);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      o.canvas.dataset.ready = "";
      dirty = false;
      lastPaint = now;
    }
    schedule();
  };

  const resizeObserver = new ResizeObserver(() => {
    sizeDirty = true;
    invalidate();
  });
  resizeObserver.observe(o.canvas);

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch" || !o.pointer()) return;
    const r = o.host.getBoundingClientRect();
    target[0] = Math.min(Math.max((e.clientX - r.left) / Math.max(r.width, 1), 0), 1);
    target[1] = 1 - Math.min(Math.max((e.clientY - r.top) / Math.max(r.height, 1), 0), 1);
    schedule();
  };
  const onLeave = () => {
    target[0] = target[1] = 0.5;
    schedule();
  };
  o.host.addEventListener("pointermove", onMove);
  o.host.addEventListener("pointerleave", onLeave);

  return {
    invalidate,
    sync(next: boolean) {
      if (visible !== next) {
        visible = next;
        lastPaint = 0;
      }
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    },
    dispose() {
      visible = false;
      delete o.canvas.dataset.ready;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      o.host.removeEventListener("pointermove", onMove);
      o.host.removeEventListener("pointerleave", onLeave);
      gl.deleteBuffer(buffer);
      disposeProgram();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** Starts the field once the host nears the viewport. Call from onSettled and return its dispose. */
export function mountShaderField(o: ShaderFieldOptions): ShaderField {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = motion.matches;
  let renderer: ReturnType<typeof createRenderer> = null;
  let near = false;
  const still = () => reduced || o.paused();
  const sync = () => {
    const visible = near && document.visibilityState === "visible";
    if (visible && !renderer) renderer = createRenderer(o, still);
    renderer?.sync(visible);
  };
  const onMotion = () => {
    reduced = motion.matches;
    renderer?.invalidate();
  };
  const io = new IntersectionObserver(
    ([entry]) => {
      near = entry!.isIntersecting;
      sync();
    },
    { rootMargin: "160px 0px" },
  );
  io.observe(o.host);
  motion.addEventListener("change", onMotion);
  document.addEventListener("visibilitychange", sync);
  return {
    invalidate: () => renderer?.invalidate(),
    dispose() {
      io.disconnect();
      motion.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", sync);
      renderer?.dispose();
      renderer = null;
    },
  };
}

/** Resolves CSS colours (theme variables, color-mix, oklch) to sRGB triples from 0 to 1. */
export function resolveColors(host: HTMLElement, colors: string[]): number[] {
  const probe = document.createElement("span");
  probe.style.display = "none";
  host.append(probe);
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const out: number[] = [];
  for (const c of colors) {
    probe.style.color = "";
    probe.style.color = c;
    const computed = getComputedStyle(probe).color;
    if (!ctx) {
      out.push(0, 0, 0);
      continue;
    }
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
    out.push(r / 255, g / 255, b / 255);
  }
  probe.remove();
  return out;
}

/** Calls `fn` when the theme changes what `var(--…)` colours resolve to. Returns a cleanup. */
export function onThemeChange(fn: () => void): () => void {
  const observer = new MutationObserver(fn);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });
  return () => observer.disconnect();
}

/** A 200px monochrome noise tile as a CSS url(), for a grain overlay drawn at full resolution. */
export const GRAIN_TILE = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`,
)}")`;
