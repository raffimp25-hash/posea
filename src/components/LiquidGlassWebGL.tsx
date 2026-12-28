import { useEffect, useRef } from 'react';

const VERTEX_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Ambient refractive studio caustic field.
 * Renders vivid flowing macOS-inspired liquid-glass caustic ribbons (glacier sapphire, aqua mist,
 * rose quartz, champagne gold, and sage mint) with cursor lens bending so translucent glass
 * surfaces clearly refract light beneath every card and floating bar.
 */
const BACKDROP_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_res;
uniform float u_scroll;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
        dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
    mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
        dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;

  // Convex cursor liquid-glass lens bending
  vec2 toCursor = uv - m;
  float cursorDist = length(toCursor);
  float lensFactor = exp(-cursorDist * cursorDist * 3.8);
  vec2 refractedUv = uv - toCursor * lensFactor * 0.24;

  float t = u_time * 0.24;
  float scrollShift = u_scroll * 0.65;

  // Multi-octave fluid domain warping for distinct caustic ribbons
  vec2 q = vec2(
    noise(refractedUv * 1.45 + vec2(t, -t * 0.62 + scrollShift)),
    noise(refractedUv * 1.45 + vec2(-t * 0.7, t * 0.8 + 4.1))
  );
  vec2 r = vec2(
    noise(refractedUv * 2.2 + q * 1.35 + vec2(1.9, t * 0.45)),
    noise(refractedUv * 2.2 + q * 1.35 + vec2(-2.6, -scrollShift * 0.7))
  );

  float field = noise(refractedUv * 1.7 + r * 1.15 + vec2(0.0, scrollShift * 0.5));
  float waveA = sin((refractedUv.x * 3.4 + refractedUv.y * 2.5) + field * 4.2 + t * 1.5);
  float waveB = cos((refractedUv.x * 2.1 - refractedUv.y * 3.2) + r.x * 3.6 - t * 1.1);

  float ripple = waveA * 0.5 + 0.5;
  float ribbonMask = pow(1.0 - abs(waveA * 0.62 + waveB * 0.38), 2.4);
  float causticFold = pow(clamp(1.0 - abs(sin(field * 4.8 + refractedUv.x * 2.0 + t)), 0.0, 1.0), 3.0);

  // Rich luminous studio refraction palette (high visibility while preserving #1F2429 ink readability)
  vec3 base = vec3(0.84, 0.885, 0.955);
  vec3 sapphire = vec3(0.38, 0.62, 0.96);
  vec3 aquaMist = vec3(0.34, 0.81, 0.88);
  vec3 roseQuartz = vec3(0.95, 0.55, 0.70);
  vec3 champagne = vec3(0.96, 0.78, 0.45);
  vec3 sageMint = vec3(0.42, 0.80, 0.68);

  vec3 col = base;
  col = mix(col, sapphire, smoothstep(-0.22, 0.62, field) * 0.64);
  col = mix(col, aquaMist, smoothstep(-0.1, 0.75, q.y) * 0.48);
  col = mix(col, roseQuartz, smoothstep(0.02, 0.78, r.y) * 0.54);
  col = mix(col, champagne, smoothstep(0.18, 0.88, ripple) * 0.46);
  col = mix(col, sageMint, smoothstep(-0.12, 0.68, q.x) * 0.36);

  // Bright water-glass caustic light lines & cursor refraction bloom
  col += vec3(1.0, 0.996, 0.99) * ribbonMask * 0.24;
  col += vec3(0.98, 0.995, 1.0) * causticFold * 0.22;
  col += vec3(1.0, 0.992, 0.98) * lensFactor * 0.22;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

/**
 * Interactive Liquid Glass optical lens overlay shader.
 * Renders crisp macOS Fresnel bevel thickness, curved glass reflection arcs,
 * and vibrant RGB prismatic edge dispersion around focal glass containers.
 */
const LENS_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_res;
uniform float u_hover;

float roundedBoxSDF(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 ratio = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * ratio;
  vec2 halfSize = ratio * 0.5;
  float radius = min(halfSize.x, halfSize.y) * 0.12;
  float d = roundedBoxSDF(p, halfSize, radius);

  // Sharp glass rim & bevel falloff inward
  float edgeDist = max(0.0, -d);
  float crispRim = exp(-edgeDist * 88.0);
  float outerMeniscus = exp(-edgeDist * 28.0);
  float bevelBand = exp(-edgeDist * 10.5);

  vec2 m = (u_mouse - 0.5) * ratio;
  float pointerDist = length(p - m);
  float specularSpot = exp(-pointerDist * pointerDist * 2.8) * (0.3 + 0.7 * u_hover);

  // Curved glass meniscus highlight band sweeping with pointer
  float arcWave = sin((p.x - m.x * 0.55) * 4.5 + (p.y - m.y * 0.55) * 3.8 + u_time * 0.75);
  float glassSweep = pow(clamp(1.0 - abs(arcWave), 0.0, 1.0), 4.0) * (0.35 + 0.65 * u_hover);

  // Directional Fresnel sheen (top-left light + pointer)
  float topLight = smoothstep(-0.55, 0.75, (-p.y * 0.88 - p.x * 0.45) / max(length(halfSize), 0.01));
  float angle = atan(p.y - m.y * 0.5, p.x - m.x * 0.5);
  float wave = sin(angle * 2.0 + u_time * 0.9) * 0.5 + 0.5;

  // Vivid RGB prismatic dispersion strictly inside the beveled edge
  float prismPhase = angle * 2.2 - u_time * 0.55 + pointerDist * 4.2;
  vec3 prism = vec3(
    0.52 + 0.48 * sin(prismPhase),
    0.64 + 0.36 * sin(prismPhase + 2.094),
    0.72 + 0.28 * sin(prismPhase + 4.188)
  );

  vec3 shadowRim = vec3(0.42, 0.56, 0.78);
  vec3 brightRim = vec3(1.0, 0.998, 0.995);

  vec3 col = mix(shadowRim, brightRim, 0.48 + 0.52 * topLight);
  col = mix(col, prism, outerMeniscus * (0.62 + 0.32 * wave));
  col += brightRim * (crispRim * 0.95 + specularSpot * 0.62 + glassSweep * 0.45);

  float alpha = clamp(
    crispRim * (0.72 + 0.18 * u_hover) +
    outerMeniscus * (0.34 + 0.28 * u_hover) +
    bevelBand * (0.14 + 0.12 * topLight) +
    glassSweep * 0.12 +
    specularSpot * 0.24,
    0.0,
    0.82
  );

  gl_FragColor = vec4(col, alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vertSrc: string, fragSrc: string): WebGLProgram | null {
  const vert = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vert);
  gl.attachShader(prog, frag);
  gl.linkProgram(prog);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function setupFullscreenQuad(gl: WebGLRenderingContext, prog: WebGLProgram): WebGLBuffer | null {
  const buf = gl.createBuffer();
  if (!buf) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  return buf;
}

/**
 * Shared full-viewport WebGL background layer that drives the luminous caustic backdrop
 * behind Posea's hybrid liquid glass surfaces. Falls back silently if WebGL is unavailable.
 */
export function LiquidGlassBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;

    const prog = createProgram(gl, VERTEX_SRC, BACKDROP_FRAG);
    if (!prog) return;
    gl.useProgram(prog);
    const buf = setupFullscreenQuad(gl, prog);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uScroll = gl.getUniformLocation(prog, 'u_scroll');

    let targetX = 0.5;
    let targetY = 0.35;
    let mouseX = 0.5;
    let mouseY = 0.35;
    let scrollVal = 0;

    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(window.innerWidth * dpr * 0.65));
      const h = Math.max(1, Math.round(window.innerHeight * dpr * 0.65));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX / Math.max(1, window.innerWidth);
      targetY = 1 - e.clientY / Math.max(1, window.innerHeight);
    };
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollVal = window.scrollY / max;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    let raf = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      mouseX += (targetX - mouseX) * 0.06;
      mouseY += (targetY - mouseY) * 0.06;
      const elapsed = reduced ? 0 : (now - start) * 0.001;
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uScroll, scrollVal);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    raf = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, []);

  return <canvas ref={canvasRef} className="lg-webgl-backdrop" aria-hidden="true" />;
}

/**
 * Overlay WebGL shader canvas for focal glass stages (e.g., Hero showcase, Studio preview).
 * Renders real-time Fresnel bevel sheen & chromatic prism meniscus over a CSS glass surface.
 */
export function LiquidGlassLensOverlay({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;

    const prog = createProgram(gl, VERTEX_SRC, LENS_FRAG);
    if (!prog) return;
    gl.useProgram(prog);
    const buf = setupFullscreenQuad(gl, prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uHover = gl.getUniformLocation(prog, 'u_hover');

    let targetX = 0.25;
    let targetY = 0.8;
    let mouseX = 0.25;
    let mouseY = 0.8;
    let targetHover = 0.2;
    let hover = 0.2;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(2, Math.round(rect.width * dpr));
      const h = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(parent);

    const onEnter = () => {
      targetHover = 1;
    };
    const onLeave = () => {
      targetHover = 0.2;
      targetX = 0.25;
      targetY = 0.8;
    };
    const onMove = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = (e.clientX - rect.left) / rect.width;
      targetY = 1 - (e.clientY - rect.top) / rect.height;
      targetHover = 1;
    };

    parent.addEventListener('pointerenter', onEnter);
    parent.addEventListener('pointerleave', onLeave);
    parent.addEventListener('pointermove', onMove);

    let raf = 0;
    const start = performance.now();

    const render = (now: number) => {
      mouseX += (targetX - mouseX) * 0.11;
      mouseY += (targetY - mouseY) * 0.11;
      hover += (targetHover - hover) * 0.1;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, reduced ? 0 : (now - start) * 0.001);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uHover, hover);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced) {
        raf = requestAnimationFrame(render);
      }
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      parent.removeEventListener('pointerenter', onEnter);
      parent.removeEventListener('pointerleave', onLeave);
      parent.removeEventListener('pointermove', onMove);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, []);

  return <canvas ref={canvasRef} className={`lg-webgl-lens ${className}`.trim()} aria-hidden="true" />;
}
