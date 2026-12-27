// Draws lit 3D bricks with WebGL 2. One unit is one CSS pixel, and the plane z = 0
// is the page, so a brick at (x, y) is at the same place as an element at (x, y).
const FIELDS = 12; // x y w h, z depth rx rz, r g b fixed

const vertex = `#version 300 es
layout(location=0) in vec3 corner;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 rect;
layout(location=3) in vec4 body;
layout(location=4) in vec4 paint;
uniform vec2 size;
uniform vec2 tilt;
uniform float eye;
uniform bool shadow;
uniform vec4 edge;
out vec3 color;
mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 turnZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }
void main() {
  mat3 spin = turnZ(body.w) * turnX(body.z);
  vec3 p = spin * (corner * vec3(rect.zw, body.y));
  p += vec3(rect.xy + rect.zw * .5 - size * .5, body.x + body.y * .5);
  if (shadow) p = vec3(p.xy + vec2(.42, .5) * max(0., p.z), 0.);
  // This is the same as "perspective() rotateX() rotateY()" in CSS.
  p = turnX(tilt.x * (1. - paint.w)) * turnY(tilt.y * (1. - paint.w)) * p;
  float w = (eye - p.z) / eye;
  gl_Position = vec4(p.x / size.x * 2., -p.y / size.y * 2., -p.z / eye * .9 * w, w);
  vec3 n = spin * normal;
  float light = .5 + .5 * max(0., dot(n, normalize(vec3(-.35, -.75, 1.6)))) + .16 * max(0., -n.y);
  // The sides of the bricks of a picture have the color of its project.
  vec3 base = mix(paint.rgb, edge.rgb, edge.a * (1. - paint.w) * step(abs(normal.z), .5));
  color = base * light * 1.05;
}`;

const fragment = `#version 300 es
precision mediump float;
in vec3 color;
uniform bool shadow;
out vec4 result;
void main() { result = shadow ? vec4(0, 0, 0, .15) : vec4(color, 1); }`;

/** The 36 corners of a cube, each with the direction of its side. */
function cube() {
  const out = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      const corner = (u, v) => {
        const p = [0, 0, 0];
        p[axis] = side / 2;
        p[(axis + 1) % 3] = u / 2;
        p[(axis + 2) % 3] = v / 2;
        const n = [0, 0, 0];
        n[axis] = side;
        return [...p, ...n];
      };
      out.push(...[[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => corner(u, v)));
    }
  }
  return new Float32Array(out);
}

export function createBricks(canvas, count, eye) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error("WebGL 2 is not available");
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "The shaders failed");
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, cube(), gl.STATIC_DRAW);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
  }
  const data = new Float32Array(count * FIELDS);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1, 2]) {
    gl.enableVertexAttribArray(i + 2);
    gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, FIELDS * 4, i * 16);
    gl.vertexAttribDivisor(i + 2, 1);
  }
  const uniform = Object.fromEntries(["size", "tilt", "eye", "shadow", "edge"].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.uniform1f(uniform.eye, eye);
  gl.enable(gl.DEPTH_TEST);

  return function draw(bars, width, height, tilt, edge) {
    bars.forEach((b, i) => {
      data.set([b.x, b.y, Math.max(0.5, b.w), Math.max(0.5, b.h), b.z, Math.max(0.5, b.d), b.rx, b.rz, b.c[0] / 255, b.c[1] / 255, b.c[2] / 255, b.fixed], i * FIELDS);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.uniform2f(uniform.size, width, height);
    gl.uniform2f(uniform.tilt, tilt.x, tilt.y);
    gl.uniform4f(uniform.edge, ...(edge ?? [0, 0, 0]).map((v) => v / 255), edge ? 1 : 0);
    // All shadows are on one plane, and the depth test lets each pixel get only one.
    gl.uniform1i(uniform.shadow, 1);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, bars.length);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniform.shadow, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, bars.length);
  };
}
