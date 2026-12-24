// A tiny WebGL2 renderer that draws two things, rounded boxes and rounded cylinders, lit by one
// sun with soft shadows. A box can carry a label (a cell of the atlas in labels.ts) on its front.
// Written by hand instead of adding three.js so the page stays light on phones.

export type Mat = number[]; // column-major 4x4
export type Rgb = [number, number, number];

export const mul = (a: Mat, b: Mat): Mat => {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};

/** Move, then rotate around Y, X and Z (in that order). No scale, so normals stay valid. */
export const place = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): Mat => {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)];
  const turnY = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, x, y, z, 1];
  const turnX = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1];
  const turnZ = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return mul(mul(turnY, turnX), turnZ);
};

const lookAt = (eye: Rgb, at: Rgb): Mat => {
  const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = unit([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]);
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
};
const perspective = (fov: number, aspect: number, near: number, far: number): Mat => {
  const f = 1 / Math.tan(fov / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
};
const ortho = (half: number, near: number, far: number): Mat =>
  [1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1];

const VERT = `#version 300 es
layout(location=0) in vec3 corner;  // which corner of the shape, -1 to 1 per axis
layout(location=1) in vec3 dir;     // direction from that corner's centre: also the normal
layout(location=2) in mat4 model;
layout(location=6) in vec4 size;    // w, h, d, corner radius
layout(location=7) in vec3 tint;
layout(location=8) in vec3 extra;   // glow, label (0 = none), taper
uniform mat4 view, sunView;
out vec3 vNormal, vTint, vWorld, vFace; out vec4 vSun; out vec2 vExtra;
void main() {
  float r = min(size.w, min(size.x, min(size.y, size.z)) * 0.5);
  vec3 local = corner * (size.xyz * 0.5 - r) + dir * r;
  vec3 shaped = local;
  shaped.x *= 1.0 - extra.z * smoothstep(0.1, -0.5, local.y / size.y); // taper: narrower towards the bottom, for the jaw
  vec4 world = model * vec4(shaped, 1.0);
  vNormal = mat3(model) * dir; vTint = tint; vWorld = world.xyz; vSun = sunView * world;
  vFace = vec3(local.xy / size.xy + 0.5, dir.z); vExtra = extra.xy;
  gl_Position = view * world;
}`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vNormal, vTint, vWorld, vFace; in vec4 vSun; in vec2 vExtra;
uniform sampler2DShadow shadow; uniform sampler2D labels;
uniform vec3 sun, eye; uniform vec3 light; // ambient, sun, rim strength
out vec4 color;
void main() {
  vec3 n = normalize(vNormal), toEye = normalize(eye - vWorld);
  vec3 base = pow(vTint, vec3(2.2));
  // Sampled outside the branch: mip levels need derivatives everywhere.
  float cell = max(floor(vExtra.y + 0.5) - 1.0, 0.0);
  vec2 inCell = vec2(vFace.x, 1.0 - vFace.y);
  vec4 ink = texture(labels, (vec2(mod(cell, 4.0), floor(cell / 4.0)) + inCell) / vec2(4.0, float(textureSize(labels, 0).y) / 256.0));
  if (vExtra.y > 0.5) base = mix(base, base * (1.0 - ink.a) + ink.rgb * ink.rgb / max(ink.a, 0.001), smoothstep(0.1, 0.45, vFace.z));

  float facing = max(dot(n, sun), 0.0);
  vec3 p = vSun.xyz * 0.5 + 0.5;
  float bias = 0.0015 + 0.005 * (1.0 - facing), lit = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++)
    lit += texture(shadow, vec3(p.xy + vec2(x, y) * 0.0013, p.z - bias));
  lit = mix(lit / 25.0, 1.0, smoothstep(0.92, 1.0, max(abs(vSun.x), abs(vSun.y)))); // no shadows past the edge of the map
  vec3 sky = mix(vec3(0.80, 0.80, 0.86), vec3(1.0, 1.0, 1.02), n.y * 0.5 + 0.5);
  float ground = vWorld.y > 0.001 ? mix(0.74, 1.0, smoothstep(0.0, 1.1, vWorld.y)) : 1.0; // darker near the floor
  float shine = pow(max(dot(n, normalize(sun + toEye)), 0.0), 48.0) * 0.16 * lit;
  float edge = pow(1.0 - max(dot(n, toEye), 0.0), 3.0) * light.z * smoothstep(-0.2, 0.6, n.y + n.x * 0.6) * step(0.001, vWorld.y); // props only, not the floor
  vec3 c = base * (light.x * sky * ground + light.y * facing * lit) + shine * light.y + vec3(0.30, 0.52, 1.0) * edge;
  c = mix(c, base, vExtra.x);
  float alpha = smoothstep(-1.25, -0.3, vWorld.y); // the base melts into the page
  color = vec4(pow(c, vec3(1.0 / 2.2)) * alpha, alpha);
}`;
const DEPTH_FRAG = `#version 300 es
precision mediump float; void main() {}`;

/** One rounded cube: each face is a grid whose points bunch up at the edges. */
function cube(cuts: number) { // cuts: how many pieces each rounded edge is made of
  const bend = Array.from({ length: cuts + 1 }, (_, i) => Math.tan((i / cuts) * (Math.PI / 4)));
  const steps = [...bend.map((o) => [-1, -o]).reverse(), ...bend.map((o) => [1, o])]; // [corner, offset]
  const n = steps.length;
  const verts: number[] = [];
  const index: number[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const base = verts.length / 6;
      for (const [cu, ou] of steps)
        for (const [cv, ov] of steps) {
          const corner = [0, 0, 0];
          const dir = [0, 0, 0];
          const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
          corner[axis] = side; corner[u] = cu; corner[v] = cv;
          dir[axis] = side; dir[u] = ou; dir[v] = ov;
          const l = Math.hypot(...dir);
          verts.push(...corner, ...dir.map((n) => n / l));
        }
      for (let a = 0; a < n - 1; a++)
        for (let b = 0; b < n - 1; b++) {
          const i = base + a * n + b;
          index.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
        }
    }
  return { verts: new Float32Array(verts), index: new Uint16Array(index) };
}

/** An upright cylinder with a rounded rim, in the same corner + direction form as the cube. */
function cylinder() {
  const around = 56;
  const profile = [[0, -1, 0, -1], [1, -1, 0, -1], [1, -1, 1, -1], [1, -1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 1], [1, 1, 0, 1], [0, 1, 0, 1]]; // corner out, corner y, dir out, dir y
  const verts: number[] = [];
  const index: number[] = [];
  profile.forEach(([co, cy, dx, dy], ring) => {
    const l = Math.hypot(dx, dy);
    for (let i = 0; i <= around; i++) {
      const [c, s] = [Math.cos((i / around) * Math.PI * 2), Math.sin((i / around) * Math.PI * 2)];
      verts.push(co * c, cy, co * s, (dx / l) * c, dy / l, (dx / l) * s);
      const at = ring * (around + 1) + i;
      if (ring < profile.length - 1 && i < around) index.push(at, at + 1, at + around + 1, at + 1, at + around + 2, at + around + 1);
    }
  });
  return { verts: new Float32Array(verts), index: new Uint16Array(index) };
}

const FLOATS = 26; // model 16 + size 4 + tint 3 + glow 1 + label 1 + taper 1
const SHADOW_SIZE = 2048;
const REACH = 9; // how far from the centre shadows go
const SUN: Rgb = [-0.44, 0.74, 0.51];

/** Returns null when WebGL2 is missing or a shader fails; the page then shows text only. */
export function createRenderer(canvas: HTMLCanvasElement, max: number, labels: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return null;

  const program = (frag: string) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
    console.warn('Stage shader failed:', gl.getProgramInfoLog(p));
    return null;
  };
  const main = program(FRAG);
  const depth = program(DEPTH_FRAG);
  if (!main || !depth) return null;

  const batch = ({ verts, index }: ReturnType<typeof cube>) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    for (const [at, offset] of [[0, 0], [1, 12]]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const data = new Float32Array(max * FLOATS);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const [at, count, offset] of [[2, 4, 0], [3, 4, 4], [4, 4, 8], [5, 4, 12], [6, 4, 16], [7, 3, 20], [8, 3, 23]]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, FLOATS * 4, offset * 4);
      gl.vertexAttribDivisor(at, 1);
    }
    return { vao, buffer, data, points: index.length, count: 0 };
  };
  const boxes = batch(cube(2));
  const softs = batch(cube(6));
  const rounds = batch(cylinder());
  const batches = [boxes, softs, rounds];

  const atlas = gl.createTexture();
  const upload = () => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, labels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.activeTexture(gl.TEXTURE0);
  };
  upload();

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const texture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture;
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.enable(gl.DEPTH_TEST);

  const sunView = mul(ortho(REACH, 1, 40), lookAt([SUN[0] * 20, SUN[1] * 20 + 2, SUN[2] * 20], [0, 2, 0]));
  const at = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name);
  gl.useProgram(depth);
  gl.uniformMatrix4fv(at(depth, 'view'), false, sunView);
  gl.useProgram(main);
  gl.uniformMatrix4fv(at(main, 'sunView'), false, sunView);
  gl.uniform3fv(at(main, 'sun'), SUN);
  gl.uniform1i(at(main, 'labels'), 1);
  const uEye = at(main, 'eye');
  const uView = at(main, 'view');
  const uLight = at(main, 'light');

  return {
    /** Call after redrawing the label canvas. */
    upload,
    box(model: Mat, w: number, h: number, d: number, tint: Rgb, radius = 0.05, look: { round?: boolean; soft?: boolean; glow?: number; label?: number; taper?: number } = {}) {
      const b = look.round ? rounds : look.soft ? softs : boxes;
      if (b.count >= max || Math.min(w, h, d) < 0.01) return;
      const o = b.count++ * FLOATS;
      b.data.set(model, o);
      b.data.set([w, h, d, radius, ...tint, look.glow ?? 0, look.label ?? 0, look.taper ?? 0], o + 16);
    },
    draw(eye: Rgb, look: Rgb, fov: number, light: Rgb) {
      const dpr = Math.min(devicePixelRatio, 2);
      const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      for (const b of batches) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, b.count * FLOATS);
      }
      const paint = () => {
        for (const b of batches) {
          gl.bindVertexArray(b.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, b.points, gl.UNSIGNED_SHORT, 0, b.count);
        }
      };

      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth);
      // The shadow texture cannot be bound for reading while it is being written.
      gl.bindTexture(gl.TEXTURE_2D, null);
      paint();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniformMatrix4fv(uView, false, mul(perspective(fov, w / Math.max(h, 1), 1, 80), lookAt(eye, look)));
      gl.uniform3fv(uLight, light);
      gl.uniform3fv(uEye, eye);
      paint();
      for (const b of batches) b.count = 0;
    },
  };
}
export type Renderer = NonNullable<ReturnType<typeof createRenderer>>;
