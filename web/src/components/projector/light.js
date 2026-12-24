// Everything made of light or shade: the short beam, dust, lens halo and contact shadow.
// All of them are flat cards with soft shaders, so there is no edge to clip or see.
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from "three";

const soft = (uniforms, vertexShader, fragmentShader) =>
  new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
const UV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Card in the plane of the screen: y runs along the beam, 0 at the glass, 1 at its end. */
export function makeBeam(length, r0, spreadDeg, color, opacity) {
  const r1 = r0 + length * Math.tan(((spreadDeg / 2) * Math.PI) / 180);
  const half = r1 * 1.5;
  const geo = new PlaneGeometry(half * 2, length).translate(0, length / 2, 0);
  const mat = soft(
    {
      uColor: { value: new Color(color) },
      uOpacity: { value: opacity },
      uLevel: { value: 0 },
      uTime: { value: 0 },
      uR0: { value: r0 / half },
      uR1: { value: r1 / half },
    },
    UV,
    `varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity, uLevel, uTime, uR0, uR1;
     void main(){
       float t = vUv.y;
       float r = abs(vUv.x * 2.0 - 1.0) / mix(uR0, uR1, t);
       float across = 1.0 - smoothstep(0.35, mix(1.05, 1.4, t), r);
       float along = pow(1.0 - t, 1.5) * smoothstep(0.0, 0.05, t);
       float haze = 0.92 + 0.08 * sin(t * 9.0 - uTime * 0.9 + r * 2.0);
       gl_FragColor = vec4(uColor, uOpacity * uLevel * across * along * haze);
       #include <colorspace_fragment>
     }`,
  );
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = 3;
  return mesh;
}

/** Specks drifting up inside the beam only; their paths are worked out on the GPU. */
export function makeDust(count, length, r0, spreadDeg, color) {
  const seeds = [];
  for (let i = 0; i < count; i++)
    seeds.push((i * 0.618034) % 1, ((i * 0.754877) % 1) * 2 - 1, (i * 0.56984) % 1);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(seeds, 3));
  const mat = soft(
    {
      uColor: { value: new Color(color) },
      uLevel: { value: 0 },
      uTime: { value: 0 },
      uLen: { value: length },
      uR0: { value: r0 },
      uTan: { value: Math.tan(((spreadDeg / 2) * Math.PI) / 180) },
      uPx: { value: 1 },
    },
    `uniform float uTime, uLen, uR0, uTan, uPx; varying float vA;
     void main(){
       float t = fract(position.x + uTime * (0.035 + 0.03 * position.z));
       float y = t * uLen * 0.85;
       float w = (uR0 + y * uTan) * 0.8;
       vec3 p = vec3((position.y + 0.18 * sin(uTime * 0.5 + position.z * 20.0)) * w, y, 0.0);
       vA = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.45, 1.0, t)) * (0.45 + 0.55 * position.z);
       gl_PointSize = (1.6 + 1.3 * position.z) * uPx;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
     }`,
    `uniform vec3 uColor; uniform float uLevel; varying float vA;
     void main(){
       float a = 1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5));
       gl_FragColor = vec4(uColor, a * vA * uLevel * 0.8);
       #include <colorspace_fragment>
     }`,
  );
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
}

export function makeHalo(size, color, strength) {
  const mesh = new Mesh(
    new PlaneGeometry(size, size),
    soft(
      { uColor: { value: new Color(color) }, uLevel: { value: 0 }, uStrength: { value: strength } },
      UV,
      `varying vec2 vUv; uniform vec3 uColor; uniform float uLevel, uStrength;
     void main(){
       float d = length(vUv - 0.5) * 2.0;
       gl_FragColor = vec4(uColor, pow(max(0.0, 1.0 - d), 2.4) * uLevel * uStrength);
       #include <colorspace_fragment>
     }`,
    ),
  );
  mesh.renderOrder = 2;
  return mesh;
}

export function makeShadow(w, d) {
  const mesh = new Mesh(
    new PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    soft(
      {},
      UV,
      `varying vec2 vUv;
     void main(){
       vec2 p = abs(vUv - 0.5) * 2.0;
       float wide = 1.0 - smoothstep(0.2, 1.0, length(p));
       float contact = 1.0 - smoothstep(0.55, 0.78, max(p.x, p.y * 0.95));
       gl_FragColor = vec4(0.10, 0.10, 0.06, wide * 0.30 + contact * wide * 0.32);
     }`,
    ),
  );
  mesh.renderOrder = -1;
  return mesh;
}
