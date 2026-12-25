// What ./film draws with: WebGL2, its programs and buffers, and the little arithmetic a camera needs.
import type {Mesh, V3} from './world';

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Where the camera is, what it looks at, how wide (degrees, top to bottom), how much it leans. */
export interface Shot {
  eye: V3;
  look: V3;
  fov: number;
  roll: number;
}
/**
 * The camera's matrix (view, then perspective), and its own sideways, upward and forward. `more`: it takes in so many times
 * the height; `up`: the picture's middle lies so far above where it looks (of half the height).
 */
export function lens({eye, look, fov, roll}: Shot, aspect: number, more = 1, up = 0) {
  const f = unit(sub(look, eye));
  const flat = unit(cross(f, [0, 1, 0]));
  const top = cross(flat, f);
  const [c, s] = [Math.cos(roll), Math.sin(roll)];
  const r: V3 = [flat[0] * c + top[0] * s, flat[1] * c + top[1] * s, flat[2] * c + top[2] * s];
  const u = cross(r, f);
  const [near, far] = [0.4, 1500];
  const h = 1 / Math.tan((fov * Math.PI) / 360) / more;
  const [a, b] = [(far + near) / (near - far), (2 * far * near) / (near - far)];
  const dot = (v: V3) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
  const w = h / aspect;
  const [x, y, z] = [dot(r), dot(u), dot(f)];
  // (Column by column.)
  const vp = new Float32Array([
    r[0] * w, u[0] * h - f[0] * up, -f[0] * a, f[0],
    r[1] * w, u[1] * h - f[1] * up, -f[1] * a, f[1],
    r[2] * w, u[2] * h - f[2] * up, -f[2] * a, f[2],
    x * w, y * h - z * up, -z * a + b, z,
  ]);
  return {vp, r, u, f, tan: 1 / h};
}

export type Uniform = number | V3 | number[] | Float32Array;
/** A program with its uniforms by name; what isn't in it is passed over. */
export function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${text}`);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const at: Record<string, WebGLUniformLocation | null> = {};
  return {
    p,
    /** Checked once all of them have been sent off (it waits for the compiler). */
    check() {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'gl');
    },
    use(values: Record<string, Uniform>) {
      gl.useProgram(p);
      for (const [k, v] of Object.entries(values)) {
        const l = (at[k] ??= gl.getUniformLocation(p, k));
        if (!l) continue;
        if (typeof v === 'number') gl.uniform1f(l, v);
        else if (v.length === 16) gl.uniformMatrix4fv(l, false, v);
        else if (v.length === 4) gl.uniform4fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else gl.uniform2fv(l, v);
      }
    },
  };
}

/** One buffer's numbers as attributes: [place, how many] in order; `each`: one set for each copy drawn. */
export function attributes(gl: WebGL2RenderingContext, data: Float32Array | null, places: [number, number][], each = 0) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const size = places.reduce((n, [, k]) => n + k, 0) * 4;
  let from = 0;
  for (const [place, k] of places) {
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, k, gl.FLOAT, false, size, from);
    gl.vertexAttribDivisor(place, each);
    from += k * 4;
  }
  return b;
}
/** A mesh ready to draw (3 numbers for the place, the rest at 1), and copies of it if it has them. */
export function solid(gl: WebGL2RenderingContext, m: Mesh, copies?: Float32Array) {
  const v = gl.createVertexArray();
  gl.bindVertexArray(v);
  attributes(gl, m.at, [[0, 3], [1, m.size - 3]]);
  if (copies) attributes(gl, copies, [[2, 4]], 1);
  const i = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const n = copies ? copies.length / 4 : 0;
  return () => {
    gl.bindVertexArray(v);
    if (n) gl.drawElementsInstanced(gl.TRIANGLES, m.index.length, gl.UNSIGNED_SHORT, 0, n);
    else gl.drawElements(gl.TRIANGLES, m.index.length, gl.UNSIGNED_SHORT, 0);
  };
}
/** A picture for the graphics chip. */
export function picture(gl: WebGL2RenderingContext, c: HTMLCanvasElement) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
