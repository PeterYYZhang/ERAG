/* ERAG — hero floor: a field of pixel pillars that keeps resolving into the project teasers.
   Patches split and merge (4x4 -> 2x2 -> 1) like an adaptive-resolution grid, the next
   teaser rolls in from the horizon as coarse blocks and refines, and as the floor is
   raised the pixels settle into a living mosaic of the picture.
   script.js sets window.__stage.e (0 = lying flat, 1 = facing the viewer). */
(function () {
  'use strict';

  const stage = document.getElementById('stage');
  const canvas = stage && stage.querySelector('.floor-canvas');
  const frames = window.__floorFrames;
  if (!canvas || !frames) return;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) return;   // CSS fallback stays

  const VERT = `#version 300 es
  precision highp float;
  precision highp int;
  uniform mat4 uVP;
  uniform ivec2 uGrid;
  uniform vec2 uMin, uPtr;
  uniform float uS, uT, uE, uM, uRelA, uRelB, uPtrAmp;
  uniform sampler2D uA, uB;
  out vec3 vColor;
  out vec3 vPos;
  out vec2 vEdge;      // 0..1 across the visible block, for the bevel
  flat out vec4 vFace; // x: 0 top / 1 front / 2 side, y: haze, z: 1 = showing uB, w: cells per block
  const vec2 IMG = vec2(16.0, 10.0);

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec2 mirror(vec2 u) { vec2 m = mod(u, 2.0); return mix(m, 2.0 - m, step(1.0, m)); }
  vec3 tap(sampler2D t, vec2 p, float w) {
    float texel = w / IMG.x * float(textureSize(t, 0).x);
    return textureLod(t, mirror(p / IMG + 0.5), log2(max(1.0, texel))).rgb;
  }
  float front(vec2 p) {   // 0 = old teaser, 1 = new one fully resolved
    float n = hash(floor(p / 1.6)) * 0.9 + sin(p.x * 0.6) * 0.6;
    return clamp((uM * 24.0 - (p.y + 9.0) - n) / 7.5, 0.0, 1.0);
  }

  void main() {
    ivec2 cell = ivec2(gl_InstanceID % uGrid.x, gl_InstanceID / uGrid.x);
    float flat_ = 1.0 - uE;

    // resolution of this patch: 8, 4, 2 or 1 cells per block (decided per 8x8 patch, so blocks nest)
    vec2 patch8 = uMin + (vec2(cell / 8) * 8.0 + 4.0) * uS;
    vec2 patch4 = uMin + (vec2(cell / 4) * 4.0 + 2.0) * uS;
    float kp = front(patch8);
    float d = noise(patch4 * 0.42 + vec2(uT * 0.10, -uT * 0.16)) + 0.25 * noise(patch4 * 1.3 - uT * 0.12);
    float lvl = d > 0.84 + 0.20 * uE ? 4.0 : d > 0.56 + 0.22 * uE ? 2.0 : 1.0;
    if (kp > 0.0 && kp < 1.0) lvl = max(lvl, kp < 0.35 ? 8.0 : kp < 0.65 ? 4.0 : kp < 0.88 ? 2.0 : 1.0);
    int b = int(lvl);
    ivec2 org = (cell / b) * b;
    vec2 ctr = uMin + (vec2(org) + lvl * 0.5) * uS;

    float k = front(patch8);
    bool isB = k > 0.0;
    vec3 c = isB ? tap(uB, ctr, uS * lvl) : tap(uA, ctr, uS * lvl);
    float lum = dot(c, vec3(0.3, 0.59, 0.11));

    float wave = sin(ctr.x * 0.55 + uT * 0.6) * 0.5 + sin(ctr.y * 0.9 - uT * 0.8 + ctr.x * 0.35) * 0.35
               + sin((ctr.x * 0.7 + ctr.y) * 1.5 + uT * 1.1) * 0.15;
    float r = distance(ctr, uPtr);
    float rip = sin(r * 3.6 - uT * 5.0) * exp(-r * 0.6) * uPtrAmp;
    float crest = isB && k < 1.0 ? sin(k * 3.14159) : 0.0;
    float far = smoothstep(-8.5, -3.0, ctr.y);
    float h = (wave * 0.42 + (lum - 0.5) * (isB ? uRelB : uRelA) + (hash(ctr) - 0.5) * 0.14 + rip * 0.45) * far * flat_
            + crest * 0.75 * far * (0.25 + 0.75 * flat_);

    // box: top, front (towards viewer), left and right faces
    int face = gl_VertexID / 6, v = gl_VertexID % 6;
    vec2 q = vec2(v == 1 || v == 3 || v == 4 ? 1.0 : 0.0, v == 2 || v == 4 || v == 5 ? 1.0 : 0.0);
    vec2 base = uMin + vec2(cell) * uS;
    float depth = 0.9;
    vec3 P;
    if (face == 0) P = vec3(base.x + q.x * uS, h, base.y + q.y * uS);
    else if (face == 1) P = vec3(base.x + q.x * uS, h - depth * q.y, base.y + uS);
    else P = vec3(base.x + (face == 2 ? 0.0 : uS), h - depth * q.y, base.y + q.x * uS);
    gl_Position = uVP * vec4(P, 1.0);

    c = clamp(mix(vec3(lum), c, 1.0 + 0.35 * flat_), 0.0, 1.0);
    c = mix(c, vec3(1.0), 0.10 * flat_);
    c *= 1.0 + flat_ * (wave * 0.10 + rip * 0.25) + crest * 0.12;
    vColor = c;
    vPos = P;
    vEdge = face == 0 ? (P.xz - (uMin + vec2(org) * uS)) / (uS * lvl) : vec2(0.5, q.y);
    float hz = smoothstep(-8.4, -3.4, ctr.y) * smoothstep(12.4, 9.0, abs(ctr.x));
    hz = mix(hz, smoothstep(-8.9, -5.4, ctr.y), smoothstep(0.12, 0.5, uE));
    vFace = vec4(face == 0 ? 0.0 : face == 1 ? 1.0 : 2.0, mix(hz, 1.0, smoothstep(0.7, 1.0, uE)), isB ? 1.0 : 0.0, lvl);
  }`;

  const FRAG = `#version 300 es
  precision highp float;
  uniform float uE;
  uniform sampler2D uA, uB;
  in vec3 vColor;
  in vec3 vPos;
  in vec2 vEdge;
  flat in vec4 vFace;
  out vec4 o;
  const vec2 IMG = vec2(16.0, 10.0);
  vec2 mirror(vec2 u) { vec2 m = mod(u, 2.0); return mix(m, 2.0 - m, step(1.0, m)); }
  void main() {
    vec3 c = vColor;
    float flat_ = 1.0 - uE;
    if (vFace.x < 0.5) {
      // pixels carry real detail once the floor is almost up
      vec2 uv = mirror(vPos.xz / IMG + 0.5);
      vec3 fine = vFace.z > 0.5 ? texture(uB, uv).rgb : texture(uA, uv).rgb;
      c = mix(c, fine, 0.55 * smoothstep(0.72, 1.0, uE) * step(vFace.w, 1.5));
      vec2 e = min(vEdge, 1.0 - vEdge);
      float bevel = 1.0 - smoothstep(0.0, 0.10, min(e.x, e.y));
      float lit = (vEdge.x + vEdge.y < 1.0) ? 1.0 : -1.0;
      c += bevel * lit * 0.07 * (0.45 + 0.55 * flat_);
      // seam between blocks, drawn instead of cut so nothing shows through
      vec2 px = e / max(fwidth(vEdge), vec2(1e-4));
      float seam = 1.0 - smoothstep(0.4, 1.4, min(px.x, px.y));
      float big = smoothstep(3.0, 9.0, 1.0 / max(max(fwidth(vEdge).x, fwidth(vEdge).y), 1e-4));
      c = mix(c, c * 0.72, seam * big * 0.75);
      c += (0.5 - vEdge.y) * 0.05 * flat_;
    } else {
      c *= (vFace.x < 1.5 ? 0.80 : 0.66) * mix(1.0, 0.70, vEdge.y);
      c = mix(c, vec3(0.90, 0.92, 0.95), 0.18);
    }
    c = mix(vec3(1.0), clamp(c, 0.0, 1.0), vFace.y);
    o = vec4(c, 1.0);
  }`;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs) {
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const u = {};
    for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const name = gl.getActiveUniform(prog, i).name;
      u[name] = gl.getUniformLocation(prog, name);
    }
    return { prog, u };
  }
  let pillars;
  try {
    pillars = program(VERT, FRAG);
  } catch (err) {
    console.warn('floor:', err.message);
    return;
  }
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.DEPTH_TEST);

  // ---- Timeline ----
  const HOLD = 4.6, SWEEP = 3.4, STEP = HOLD + SWEEP;
  const relief = (i) => (frames[i].id === 'superfine3d' ? 1.7 : 0.9);
  const now = stage.querySelector('.floor-now');
  let shown = -1;
  function showName(i) {
    if (!now || shown === i) return;
    shown = i;
    now.href = '#' + frames[i].id;
    now.querySelector('b').textContent = frames[i].name;
  }

  // ---- Size & camera ----
  let W = 0, H = 0, grid, cellSize;
  const X = 12.5, Z0 = -9, Z1 = 6;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    cellSize = W < 720 ? 0.125 : 0.1;
    grid = [Math.floor(2 * X / cellSize / 8) * 8, Math.floor((Z1 - Z0) / cellSize / 8) * 8];
  }
  window.addEventListener('resize', () => { resize(); dirty = true; });

  const TAN = Math.tan(20 * Math.PI / 180);
  function camera(e, copyEnd) {
    const asp = W / H;
    const cover = Math.min(5 / TAN, 8 / (TAN * asp)) * 0.97;
    const th = (27 + 63 * e) * Math.PI / 180;
    const dist = 12 + (cover - 12) * e;
    const s = Math.sin(th), c = Math.cos(th);
    const eye = [0, dist * s, dist * c];
    // project (x, y, z): view basis right=(1,0,0) up=(0,c,-s) back=(0,s,c)
    const f = 1 / TAN, n = 0.1, fr = 80;
    const A = -(fr + n) / (fr - n), B = -2 * fr * n / (fr - n);
    const tx = 0, ty = -(c * eye[1] - s * eye[2]), tz = -(s * eye[1] + c * eye[2]);
    // lens shift: put the far haze line just under the copy while the sea is flat
    const farY = f * (-s * -6.6 + ty) / -(c * -6.6 + tz);
    const shift = (1 - 2 * (copyEnd + 46) / H - farY) * (1 - e);
    // column-major: clip.y = f*view.y + shift*w, w = -view.z
    return new Float32Array([
      f / asp, 0, 0, 0,
      0, f * c - shift * s, A * s, -s,
      0, -f * s - shift * c, A * c, -c,
      f / asp * tx, f * ty - shift * tz, A * tz + B, -tz,
    ]);
  }

  // ---- Pointer ripple: intersect the view ray with the floor ----
  const ptr = { x: 0, z: 99, amp: 0, target: 0 };
  let lastVP = null;
  stage.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' || !lastVP) return;
    const b = canvas.getBoundingClientRect();
    const nx = ((ev.clientX - b.left) / b.width) * 2 - 1;
    const ny = 1 - ((ev.clientY - b.top) / b.height) * 2;
    const m = lastVP;   // solve clip.x = nx*w, clip.y = ny*w on y = 0
    const a11 = m[0] - nx * m[3], a12 = m[8] - nx * m[11], b1 = nx * m[15] - m[12];
    const a21 = m[1] - ny * m[3], a22 = m[9] - ny * m[11], b2 = ny * m[15] - m[13];
    const det = a11 * a22 - a12 * a21;
    if (Math.abs(det) < 1e-6) return;
    const x = (b1 * a22 - a12 * b2) / det, z = (a11 * b2 - a21 * b1) / det;
    const onFloor = z > Z0 && z < Z1 && Math.abs(x) < X;
    ptr.target = onFloor ? 1 : 0;
    if (onFloor) { ptr.x = x; ptr.z = z; }
  });
  stage.addEventListener('pointerleave', () => { ptr.target = 0; });

  // ---- Loop ----
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let textures = [], t = (frames.length - 1) * STEP + 0.4, last = 0, dirty = true, lastE = -1;
  function draw() {
    const st = window.__stage || { e: 0, copyEnd: H * 0.47 };
    const i = Math.floor(t / STEP) % frames.length, j = (i + 1) % frames.length;
    const m = Math.max(0, (t % STEP - HOLD) / SWEEP);
    showName(m > 0.5 ? j : i);
    const vp = camera(st.e, st.copyEnd);
    lastVP = vp;
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures[i]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures[j]);
    const { prog, u } = pillars;
    gl.useProgram(prog);
    gl.uniform1i(u.uA, 0);
    gl.uniform1i(u.uB, 1);
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform2i(u.uGrid, grid[0], grid[1]);
    gl.uniform2f(u.uMin, -grid[0] * cellSize / 2, Z1 - grid[1] * cellSize);
    gl.uniform1f(u.uS, cellSize);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uE, st.e);
    gl.uniform1f(u.uM, m);
    gl.uniform1f(u.uRelA, relief(i));
    gl.uniform1f(u.uRelB, relief(j));
    gl.uniform2f(u.uPtr, ptr.x, ptr.z);
    gl.uniform1f(u.uPtrAmp, ptr.amp);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, grid[0] * grid[1]);
    lastE = st.e;
  }
  function loop(ms) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ms - last) / 1000 || 0);
    last = ms;
    const st = window.__stage || { e: 0 };
    if (stage.classList.contains('is-away')) return;
    const frozen = still.matches || stage.classList.contains('is-paused');
    if (!frozen) t += dt;
    ptr.amp += ((frozen ? 0 : ptr.target) - ptr.amp) * Math.min(1, dt * 4);
    if (frozen && !dirty && st.e === lastE) return;
    dirty = false;
    draw();
  }

  Promise.all(frames.map((f) => { const im = new Image(); im.src = f.src; return im.decode().then(() => im); }))
    .then((imgs) => {
      textures = imgs.map((im) => {
        const tx = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tx;
      });
      resize();
      stage.classList.add('has-floor');
      window.__floor = { get time() { return t; }, seek(s) { t = s; dirty = true; draw(); } };   // handy for previews
      requestAnimationFrame(loop);
    })
    .catch((err) => console.warn('floor:', err.message));

  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); stage.classList.remove('has-floor'); });
})();
