// The renderer. Runs inside the worker (worker.js) on an off-screen canvas.
import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildProjector } from "./model.js";
import { makeBeam, makeDust, makeHalo, makeShadow } from "./light.js";

const RAD = Math.PI / 180;
// The machine is seen from behind and above, with its nose turned away from the viewer and up,
// so the whole body, not only the lens, faces the hero.

export function mount(canvas, cfg, { size, rtl = false, dpr = 1, onSlow = () => {} }) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.8;

  // `world` holds the lamps too, so flipping it for Urdu gives an exact mirror image.
  const world = new Group();
  scene.add(world);
  world.add(new HemisphereLight("#fff6e4", "#6d6a52", 0.7));
  const key = new DirectionalLight("#fff1d6", 3);
  key.position.set(-3, 5, 4);
  const rim = new DirectionalLight("#dfe6cc", 1.2);
  rim.position.set(4, 3, -3);
  world.add(key, key.target, rim, rim.target);

  const LOOK_DOWN = cfg.lookDown * RAD;
  const machine = buildProjector(cfg.tilt * RAD);
  const { optics, reels, sprockets, film } = machine;
  world.add(machine.root);
  const shadow = makeShadow(2.9, 1.9);
  shadow.position.set(0.1, 0.002, 0.04);
  machine.root.add(shadow);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(0, Math.sin(LOOK_DOWN) * 10, Math.cos(LOOK_DOWN) * 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const toView = (v) => v.applyMatrix4(camera.matrixWorldInverse);

  /** Where the glass is and which way it points, in screen units (y up), read from the model. */
  function axis() {
    world.updateMatrixWorld(true);
    const from = toView(optics.group.localToWorld(optics.tip.clone()));
    const to = toView(optics.group.localToWorld(optics.tip.clone().add(new Vector3(0, 1, 0))));
    return { from, angle: Math.atan2(to.y - from.y, to.x - from.x) / RAD };
  }
  // Turn the whole machine until its lens points at the wanted screen angle. The lens is fixed
  // straight in the front of the body, so body, lens and beam always share one direction.
  let lo = 0,
    hi = 89 * RAD;
  for (let i = 0; i < 40; i++) {
    machine.root.rotation.y = -(lo + hi) / 2;
    if (axis().angle > cfg.angle) lo = (lo + hi) / 2;
    else hi = (lo + hi) / 2;
  }

  // Frame the machine: its drawn width is `size`, and the beam always has room above the glass.
  const box = new Box3(),
    p = new Vector3();
  machine.root.traverse((o) => {
    if (!o.isMesh || o === shadow) return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++)
      box.expandByPoint(toView(p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld)));
  });
  const unit = Math.max(
    (box.max.x - box.min.x) / cfg.size,
    (box.max.y - box.min.y) / cfg.maxHeight,
  ); // screen units per CSS px at full size
  const tip = axis().from;
  const beamLen = cfg.beamLength * unit;
  const pad = 16 * unit;
  // Room for the far end of the beam, half its width included.
  const flare = (optics.radius * 0.8 + beamLen * Math.tan((cfg.beamSpread / 2) * RAD)) * 1.1;
  const top = Math.max(
    box.max.y + 3 * unit,
    tip.y + beamLen * Math.sin(cfg.angle * RAD) + flare * Math.abs(Math.cos(cfg.angle * RAD)),
  );
  const left = Math.min(
    box.min.x - pad,
    tip.x + beamLen * Math.cos(cfg.angle * RAD) - flare * Math.sin(cfg.angle * RAD),
  );
  const frame = { l: left, r: box.max.x + pad, t: top, b: box.min.y - 12 * unit };
  const wide = (frame.r - frame.l) / unit,
    tall = (frame.t - frame.b) / unit;

  const beam = makeBeam(
    beamLen,
    optics.radius * 0.8,
    cfg.beamSpread,
    cfg.beamColor,
    cfg.beamOpacity,
  );
  const dust = makeDust(cfg.particles, beamLen, optics.radius * 0.8, cfg.beamSpread, cfg.beamColor);
  const halo = makeHalo(26 * unit, cfg.beamColor, cfg.glow);
  // Cards sit in the camera's plane at the glass, turned to the lens's own measured angle.
  const cards = new Group();
  cards.add(beam, dust, halo);
  scene.add(cards);

  let scale = 1;
  let ratio = 1;
  function resize(px) {
    scale = px / cfg.size;
    // Small canvas: at least 1.5x even on plain screens, so the thin spokes stay smooth.
    ratio = Math.min(cfg.maxPixelRatio, Math.max(1.5, dpr));
    renderer.setPixelRatio(ratio);
    renderer.setSize(wide * scale, tall * scale, false); // the page sets the CSS size
    dust.material.uniforms.uPx.value = ratio * Math.max(0.8, scale);
  }
  function setDirection(isRtl) {
    world.scale.x = isRtl ? -1 : 1;
    camera.left = isRtl ? -frame.r : frame.l;
    camera.right = isRtl ? -frame.l : frame.r;
    camera.top = frame.t;
    camera.bottom = frame.b;
    camera.updateProjectionMatrix();
    const a = axis();
    cards.quaternion.copy(camera.quaternion);
    cards.rotateZ((a.angle - 90) * RAD);
    cards.position.copy(a.from.setZ(-2).applyMatrix4(camera.matrixWorld));
  }
  resize(size);
  setDirection(rtl);

  // ---------- Animation ----------
  let raf = 0,
    last = 0,
    time = 0,
    frames = 0,
    level = 0,
    speed = 0,
    hold = 0,
    dips = 0,
    pinned = null;
  let slowSum = 0,
    slowCount = 0;

  function draw(dt) {
    time += dt * cfg.animationSpeed;
    if (hold > 0) hold -= dt;
    const target = hold > 0 ? cfg.dipLevel : 1;
    // Dims quickly, comes back slowly; the first warm-up uses the same slow rise.
    level += (target - level) * (1 - Math.exp(-dt * (target < level ? 9 : 4 / cfg.warmUp)));
    speed += (1 - speed) * (1 - Math.exp((-dt * 2.5) / cfg.warmUp));
    const flicker = 1 + 0.025 * Math.sin(time * 2.1) + 0.02 * Math.sin(time * 5.3 + 1);
    const lit = pinned ?? level * flicker;

    const turn = cfg.reelSpeed * cfg.animationSpeed * speed * dt;
    reels[0].rotation.z += turn;
    reels[1].rotation.z += turn * 1.35; // less film on it, so it turns faster
    for (const s of sprockets) s.rotation.z -= turn * 2.6;
    film.material.map.offset.x -= turn * 2.2;
    optics.glass.material.emissiveIntensity = 0.15 + 1.5 * lit;
    for (const m of [beam, dust, halo]) m.material.uniforms.uLevel.value = lit;
    beam.material.uniforms.uTime.value = dust.material.uniforms.uTime.value = time;
    renderer.render(scene, camera);
    frames++;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    if (ms < 1000 / cfg.maxFps - 4) return;
    last = now;
    draw(Math.min(ms, 100) / 1000);
    // After a short settling time, give up on devices that cannot keep up.
    if (frames > 15 && ms < 1000) {
      slowSum += ms;
      if (++slowCount === 40) {
        const mean = slowSum / slowCount;
        slowSum = slowCount = 0;
        if (mean > cfg.slowFrameMs) onSlow(mean);
      }
    }
  }

  return {
    play() {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    dip() {
      hold = cfg.dipHold;
      dips++;
    },
    resize(px) {
      resize(px);
      if (!raf) draw(0);
    },
    setDirection(isRtl) {
      setDirection(isRtl);
      if (!raf) draw(0);
    },
    draw() {
      draw(0);
    },
    /** For the still picture and the tests: a frame at a fixed light level (null = normal). */
    pose(at) {
      pinned = at;
      draw(0);
    },
    cssSize: () => [wide * scale, tall * scale],
    loseContext() {
      renderer.forceContextLoss();
    },
    info() {
      const a = axis();
      const cam = [camera.left, camera.top];
      const gl = renderer.getContext(),
        chip = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        gpu: gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        turn: -machine.root.rotation.y / RAD,
        running: raf !== 0,
        frames,
        level,
        dips,
        angle: a.angle,
        ratio,
        lens: { x: ((a.from.x - cam[0]) / unit) * scale, y: ((cam[1] - a.from.y) / unit) * scale },
        beamLength: cfg.beamLength * scale,
        width: wide * scale,
        height: tall * scale,
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
