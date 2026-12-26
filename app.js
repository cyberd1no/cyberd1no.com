/* Fondo dinámico: tres escenas en un solo shader.
   0 láminas a 45°, 1 laberinto kufi, 2 rombos concéntricos.
   Cambian solas, con el botón, y se tiñen del color de la red señalada. */
(() => {
  'use strict';

  const AUTO_MS = 18000;      // tiempo en cada fondo
  const WIPE_MS = 1100;       // duración del barrido entre fondos
  const SCENES = 3;
  const TINT = {
    youtube: [.96, .2, .25], x: [.97, .45, .16], medal: [.98, .76, .08], spotify: [.44, .81, .59],
    bluesky: [.11, .74, .76], steam: [.09, .57, .67], guns: [.96, .92, .82],
  };

  /* ── Enlaces: marcan la lámina del dino y el tinte del fondo ── */
  const tint = [1, 1, 1];
  let tintTo = 0;
  const activate = net => {
    if (net) { document.body.dataset.on = net; TINT[net].forEach((v, i) => { tint[i] = v; }); }
    else delete document.body.dataset.on;
    tintTo = net ? 1 : 0;
  };
  for (const link of document.querySelectorAll('a[data-net]')) {
    const net = link.dataset.net;
    link.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') activate(net); });
    link.addEventListener('pointerleave', () => activate(null));
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) activate(net); });
    link.addEventListener('blur', () => activate(null));
  }

  /* ── WebGL ── */
  const canvas = document.getElementById('bg');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
precision highp float;
uniform vec2 R; uniform float T, A, B, K, H; uniform vec3 C;

float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }

vec3 pal(float i){
  i = mod(i, 5.);
  if (i < 1.) return vec3(.96, .20, .25);
  if (i < 2.) return vec3(.97, .45, .16);
  if (i < 3.) return vec3(.09, .57, .67);
  if (i < 4.) return vec3(.44, .81, .59);
  return vec3(.11, .74, .76);
}

// Láminas paralelas que se deslizan con cortes verticales
vec3 slabs(vec2 u, float px){
  float v = (u.x - u.y) * 3.2;
  float id = floor(v), f = fract(v);
  float h = hash(vec2(id, 7.));
  float s = u.x * .75 + T * (.03 + .07 * h) * (mod(id, 2.) < 1. ? 1. : -1.) + h * 9.;
  float seg = floor(s), g = fract(s);
  float e = px * 4.;
  float band = smoothstep(0., e, f - .07) * smoothstep(0., e, .93 - f);
  float cut = smoothstep(0., e, g - .02) * smoothstep(0., e, .98 - g);
  float r = hash(vec2(id, seg));
  return pal(floor(r * 17.)) * band * cut * step(.38, r) * mix(.12, .46, g);
}

// Eles anidadas y giradas: un sello kufi que se reescribe solo
vec3 maze(vec2 u, float px){
  float n = 5.;
  u = u * n + vec2(T * .05, 0.);
  vec2 id = floor(u), q = fract(u);
  float clock = T * .22 + hash(id) * 6.;
  float turn = floor(hash(id + floor(clock) * 1.7) * 4.);
  if (turn == 1.) q = vec2(q.y, 1. - q.x);
  else if (turn == 2.) q = 1. - q;
  else if (turn == 3.) q = vec2(1. - q.y, q.x);
  float s = abs(fract(max(q.x, q.y) * 4.) - .5);
  float e = px * n * 4.;
  float line = smoothstep(.25 - e, .25 + e, s);
  float fresh = 1. - smoothstep(0., .16, fract(clock));
  float sweep = fract((u.x - u.y) * .07 - T * .06);
  vec3 c = mix(vec3(.37, .83, .60), pal(floor(hash(id) * 5.)), fresh);
  return c * line * (.13 + .26 * smoothstep(.55, 1., sweep) + .3 * fresh);
}

// Rombos que salen del dino
vec3 rhombs(vec2 u, float px){
  vec2 c = vec2(R.x / R.y > 1. ? .42 : .5 * R.x / R.y, .5);
  float d = (abs(u.x - c.x) + abs(u.y - c.y)) * 4.2 - T * .16;
  float id = floor(d), f = fract(d);
  float e = px * 6.;
  float side = u.x > c.x == u.y > c.y ? 1. : 0.;
  float band = smoothstep(0., e, f - .1) * smoothstep(0., e, .9 - f);
  return pal(id + side * 3.) * band * mix(.08, .4, f);
}

vec3 scene(float i, vec2 u, float px){
  if (i < .5) return slabs(u, px);
  if (i < 1.5) return maze(u, px);
  return rhombs(u, px);
}

vec3 view(vec2 fc){
  vec2 u = fc / R.y;
  float px = 1. / R.y;
  float w = (fc.x + fc.y) / (R.x + R.y);
  float k = K * 1.2;
  vec3 c = scene(w < k ? B : A, u, px);
  float edge = step(abs(w - k + .02), .02) * step(.001, K) * step(K, .999);
  return mix(c, vec3(.96, .92, .82), edge * .8);
}

void main(){
  vec2 f = gl_FragCoord.xy, o = vec2(1.6, 0.);
  vec3 c = vec3(view(f + o).r, view(f).g, view(f - o).b);   // aberración cromática
  float l = max(c.r, max(c.g, c.b));
  c = mix(c, C * l * 1.15, H * .85);
  gl_FragColor = vec4(vec3(.051, .031, .02) + c, 1.);
}`;

  const uniforms = {};
  const setup = () => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['R', 'T', 'A', 'B', 'K', 'H', 'C']) uniforms[n] = gl.getUniformLocation(prog, n);
    return true;
  };
  if (!setup()) { canvas.remove(); return; }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let from = 0, to = 0, wipe = 1, tintNow = 0, time = 20, last = 0, since = 0, frame = 0;

  const draw = () => {
    gl.uniform2f(uniforms.R, canvas.width, canvas.height);
    gl.uniform1f(uniforms.T, time);
    gl.uniform1f(uniforms.A, from);
    gl.uniform1f(uniforms.B, to);
    gl.uniform1f(uniforms.K, wipe);
    gl.uniform1f(uniforms.H, tintNow);
    gl.uniform3fv(uniforms.C, tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const next = () => {
    from = to;
    to = (to + 1) % SCENES;
    wipe = still.matches ? 1 : 0;
    since = 0;
    if (still.matches) draw();
  };

  const tick = now => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(now - last, 100);
    if (dt < 15) return;
    last = now;
    since += dt;
    wipe = Math.min(1, wipe + dt / WIPE_MS);
    tintNow += (tintTo - tintNow) * Math.min(1, dt / 120);
    time += dt / 1000 * (1 + tintNow * 2.5);
    if (since > AUTO_MS) next();
    draw();
  };

  const start = () => {
    cancelAnimationFrame(frame);
    if (still.matches) { wipe = 1; tintNow = 0; draw(); }
    else frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  };

  addEventListener('resize', resize);
  still.addEventListener('change', start);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(frame); });
  canvas.addEventListener('webglcontextrestored', () => { if (setup()) { resize(); start(); } });

  const swap = document.getElementById('swap');
  swap.hidden = false;
  swap.addEventListener('click', next);

  resize();
  start();
})();
