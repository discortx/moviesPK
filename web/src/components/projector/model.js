// The machine, built from code (no downloaded model). Units are arbitrary; +X is the back,
// the lens is at -X, +Z faces the viewer, the ground is y = 0.
import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  TorusGeometry,
  Vector3,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const FACE = 0.3; // z of the housing's near side

function materials() {
  const m = (color, metalness, roughness) =>
    new MeshStandardMaterial({ color, metalness, roughness });
  return {
    olive: m("#30352a", 0.3, 0.42),
    charcoal: m("#1f211c", 0.5, 0.42),
    steel: m("#b3ad9d", 0.95, 0.3),
    brass: m("#c9a565", 0.88, 0.28),
    ivory: m("#e9dfc8", 0.05, 0.6),
  };
}

/** Collects geometry per material and merges it, so each material is one draw call. */
class Parts {
  constructor(mats) {
    this.mats = mats;
    this.byMat = new Map();
  }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.deleteAttribute("uv");
    g.clearGroups();
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    if (!this.byMat.has(mat)) this.byMat.set(mat, []);
    this.byMat.get(mat).push(g);
    return this;
  }
  build() {
    const group = new Group();
    for (const [mat, list] of this.byMat) {
      group.add(new Mesh(mergeGeometries(list), this.mats[mat]));
      list.forEach((g) => g.dispose());
    }
    return group;
  }
}

const cyl = (r, h, seg = 32, r2 = r) => new CylinderGeometry(r2, r, h, seg);
const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, r >= 0.05 ? 2 : 1, r);
const block = (w, h, d) => new BoxGeometry(w, h, d); // too small for a rounded edge to show
const HALF = Math.PI / 2;

function roundedPlate(w, h, d, r, bevel) {
  const x = -w / 2,
    y = -h / 2,
    s = new Shape();
  s.moveTo(x + r, y)
    .lineTo(x + w - r, y)
    .quadraticCurveTo(x + w, y, x + w, y + r)
    .lineTo(x + w, y + h - r)
    .quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    .lineTo(x + r, y + h)
    .quadraticCurveTo(x, y + h, x, y + h - r)
    .lineTo(x, y + r)
    .quadraticCurveTo(x, y, x + r, y);
  const g = new ExtrudeGeometry(s, {
    depth: d - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}

/** One side of a reel: a rim, five open windows and the spokes between them. */
function flange(r) {
  const s = new Shape();
  for (let i = 0; i <= 56; i++) {
    // the rim, finer than the window curves
    const a = (i / 56) * Math.PI * 2;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(r, 0);
  }
  const inner = r * 0.34,
    outer = r * 0.84,
    gap = 0.2;
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2 + gap,
      a1 = ((i + 1) / 5) * Math.PI * 2 - gap;
    const h = new Path();
    h.absarc(0, 0, outer, a0 - 0.06, a1 + 0.06, false);
    h.absarc(0, 0, inner, a1 - 0.1, a0 + 0.1, true);
    h.closePath();
    s.holes.push(h);
  }
  const g = new ExtrudeGeometry(s, {
    depth: 0.014,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
    curveSegments: 10,
  });
  g.translate(0, 0, -0.007);
  // Dish the faces a little (normals only), so light falls across the disc. It is the same all
  // the way round, so the highlight stays still while the reel turns, as on real metal.
  const pos = g.attributes.position,
    nor = g.attributes.normal,
    v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(nor.getZ(i)) < 0.9) continue;
    v.set((pos.getX(i) / r) * 0.75, (pos.getY(i) / r) * 0.75, Math.sign(nor.getZ(i))).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

function reel(mats, r, pack) {
  return new Parts(mats)
    .add("steel", flange(r), 0, 0, 0.075)
    .add("steel", flange(r), 0, 0, -0.075)
    .add("charcoal", cyl(pack, 0.12, 32), 0, 0, 0, HALF)
    .add("brass", cyl(r * 0.17, 0.24, 24), 0, 0, 0, HALF)
    .add("charcoal", cyl(r * 0.07, 0.28, 16), 0, 0, 0, HALF)
    .build();
}

function sprocket(mats, r) {
  const p = new Parts(mats)
    .add("steel", cyl(r, 0.13, 20), 0, 0, 0, HALF)
    .add("brass", cyl(r * 0.4, 0.17, 12), 0, 0, 0, HALF);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.add("steel", block(0.022, 0.022, 0.12), Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a);
  }
  return p.build();
}

/** A strip with sprocket holes and frames, drawn once on a small canvas. */
function filmTexture() {
  const c = new OffscreenCanvas(1, 1);
  c.width = 32;
  c.height = 32;
  const x = c.getContext("2d");
  x.fillStyle = "#26231d";
  x.fillRect(0, 0, 32, 32);
  x.fillStyle = "#8a7748";
  x.fillRect(3, 8, 26, 16);
  x.fillStyle = "#e9dfc8";
  for (const px of [3, 19]) {
    x.fillRect(px, 2, 7, 3);
    x.fillRect(px, 27, 7, 3);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The film: a flat ribbon following a curve, its width along Z. */
function ribbon(points, z, width) {
  const curve = new CatmullRomCurve3(
    points.map(([x, y]) => new Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const n = 90,
    len = curve.getLength(),
    pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n),
      u = ((i / n) * len) / width;
    pos.push(p.x, p.y, z - width / 2, p.x, p.y, z + width / 2);
    uv.push(u, 0, u, 1);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lens assembly. Its optical axis is local +Y; `tip` is where the light leaves the glass. */
function lens(mats) {
  const group = new Parts(mats)
    .add("steel", cyl(0.27, 0.07, 32), 0, 0.13, 0) // mounting ring
    .add("charcoal", cyl(0.2, 0.4, 32), 0, 0.25, 0) // barrel
    .add("brass", cyl(0.212, 0.045, 32), 0, 0.42, 0)
    .add("steel", cyl(0.17, 0.22, 32), 0, 0.54, 0)
    .add("charcoal", cyl(0.183, 0.09, 32), 0, 0.55, 0) // focus ring
    .add("charcoal", cyl(0.17, 0.16, 32, 0.225), 0, 0.7, 0) // hood
    .add("brass", new TorusGeometry(0.218, 0.016, 6, 32), 0, 0.78, 0, HALF)
    .build();
  const glass = new Mesh(
    cyl(0.2, 0.012, 32),
    new MeshStandardMaterial({
      color: "#fff3d6",
      emissive: "#ffd98c",
      emissiveIntensity: 0,
      roughness: 0.15,
    }),
  );
  glass.position.y = 0.785;
  group.add(glass);
  return { group, glass, tip: new Vector3(0, 0.795, 0), radius: 0.2 };
}

const PIVOT = new Vector3(0.66, 0.34, 0);

/** `tilt`: how far the head leans back, in radians. */
export function buildProjector(tilt) {
  const mats = materials();
  const root = new Group();

  // The base stands flat; everything above it is the head, which tilts up towards the hero.
  const base = new Parts(mats)
    // base and feet
    .add("charcoal", box(1.75, 0.12, 0.82, 0.05), 0.1, 0.12, 0)
    .add("brass", box(1.6, 0.02, 0.7, 0.008), 0.1, 0.19, 0)
    // hinge at the back, jack at the front
    .add("charcoal", box(0.3, 0.16, 0.5, 0.03), PIVOT.x, 0.26, 0)
    .add("steel", cyl(0.05, 0.6, 14), PIVOT.x, PIVOT.y, 0, HALF);
  const front = -0.4,
    rise = (PIVOT.x - front) * Math.tan(tilt) + 0.12;
  base
    .add("steel", cyl(0.055, rise, 14), front, 0.2 + rise / 2, 0)
    .add("brass", cyl(0.11, 0.05, 18), front, 0.24, 0);
  const head = new Group();
  const body = new Parts(mats)
    // housing
    .add("olive", roundedPlate(1.42, 0.74, FACE * 2, 0.14, 0.035), 0.12, 0.68, 0)
    // lamp house at the back, with cooling fins
    .add("charcoal", box(0.4, 0.52, 0.68, 0.06), 0.72, 0.66, 0)
    // cover plate behind the film path, and its trim
    .add("charcoal", roundedPlate(0.78, 0.54, 0.03, 0.09, 0.008), -0.12, 0.68, FACE + 0.01)
    // film gate
    .add("steel", box(0.07, 0.3, 0.16, 0.015), -0.36, 0.66, FACE + 0.06)
    .add("brass", box(0.1, 0.05, 0.18, 0.012), -0.36, 0.66, FACE + 0.07)
    // name plate, dial and switch
    .add("ivory", box(0.2, 0.07, 0.02, 0.008), 0.02, 0.47, FACE + 0.03)
    .add("steel", cyl(0.055, 0.06, 14), 0.4, 0.88, FACE + 0.03, HALF)
    .add("brass", cyl(0.03, 0.08, 10), 0.4, 0.62, FACE + 0.03, HALF)
    // reel arms and bearings
    .add("charcoal", box(0.085, 0.95, 0.06, 0.025), -0.08, 1.33, 0.2)
    .add("charcoal", box(0.085, 0.98, 0.06, 0.025), 0.82, 1.18, 0.2, 0, 0, -0.33)
    .add("steel", cyl(0.075, 0.12, 16), -0.08, 1.74, 0.23, HALF)
    .add("steel", cyl(0.075, 0.12, 16), 0.97, 1.6, 0.23, HALF);
  for (let i = 0; i < 5; i++) body.add("steel", block(0.42, 0.018, 0.7), 0.72, 0.48 + i * 0.09, 0);
  // back of the lamp house, which now faces the viewer
  body.add("steel", roundedPlate(0.42, 0.34, 0.02, 0.05, 0.006), 0.925, 0.66, 0, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++)
    body.add("charcoal", block(0.02, 0.03, 0.32), 0.945, 0.56 + i * 0.065, 0);
  for (const x of [-0.62, 0.82])
    for (const z of [-0.3, 0.3]) base.add("charcoal", cyl(0.075, 0.07, 12, 0.06), x, 0.035, z);
  head.add(body.build());
  root.add(base.build(), head);

  const Z = FACE + 0.1;
  const reels = [reel(mats, 0.5, 0.33), reel(mats, 0.5, 0.22)];
  reels[0].position.set(-0.08, 1.74, Z);
  reels[1].position.set(0.97, 1.6, Z);
  const sprockets = [sprocket(mats, 0.075), sprocket(mats, 0.075)];
  sprockets[0].position.set(-0.14, 0.84, Z - 0.01);
  sprockets[1].position.set(0.14, 0.58, Z - 0.01);
  head.add(...reels, ...sprockets);

  // Off the first reel, round a sprocket, through the gate, round the second, onto the other reel.
  const film = new Mesh(
    ribbon(
      [
        [-0.4, 1.68],
        [-0.33, 1.2],
        [-0.23, 0.9],
        [-0.16, 0.755],
        [-0.25, 0.8],
        [-0.33, 0.78],
        [-0.33, 0.62],
        [-0.27, 0.5],
        [-0.1, 0.52],
        [0.08, 0.52],
        [0.17, 0.5],
        [0.24, 0.62],
        [0.42, 1.0],
        [0.76, 1.52],
      ],
      Z,
      0.1,
    ),
    new MeshStandardMaterial({
      map: filmTexture(),
      side: DoubleSide,
      roughness: 0.4,
      metalness: 0.1,
    }),
  );
  head.add(film);

  const optics = lens(mats);
  optics.group.position.set(-0.5, 0.7, 0);
  optics.group.rotation.z = Math.PI / 2; // straight out of the front
  head.add(optics.group);

  // Tilt about the hinge.
  head.rotation.z = -tilt;
  head.position.copy(PIVOT).sub(PIVOT.clone().applyEuler(head.rotation));

  return { root, reels, sprockets, film, optics };
}
