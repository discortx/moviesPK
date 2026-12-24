import { PROJECTOR as cfg } from "./config";

/**
 * Runs the hero's projector (design.md §0.6, M22). Loaded only once the page is quiet and the
 * projector's place is near the screen (HeroProjector.tsx). It is decoration: every failure
 * ends in the still picture or in nothing, never in a broken page.
 */

export const STILL_SRC = "/projector/still.webp";

interface Lens {
  x: number;
  y: number;
}
interface Info {
  lens: Lens;
}
interface Message {
  id?: number;
  value?: unknown;
  event?: "ready" | "no-webgl" | "context-lost" | "slow" | "size";
  size?: [number, number];
}

const drawnSize = () => (cfg.sizes.find(([min]) => window.innerWidth >= min) ?? [0, 0])[1];

/** Devices that get the still picture: data saver, little memory or few cores. */
function weak(): boolean {
  const n = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return (
    n.connection?.saveData === true ||
    (n.deviceMemory ?? 8) <= 2 ||
    (n.hardwareConcurrency ?? 8) <= 2
  );
}

/** The page's side of the worker. Throws where a canvas cannot be handed to a worker. */
function mountMachine(size: number, onEvent: (event: NonNullable<Message["event"]>) => void) {
  const canvas = document.createElement("canvas");
  const offscreen = canvas.transferControlToOffscreen();
  const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const waiting = new Map<number, (value: unknown) => void>();
  let ids = 0;
  const send = (what: string, args?: unknown, transfer: Transferable[] = []) =>
    worker.postMessage({ do: what, args }, transfer);
  worker.onerror = () => onEvent("no-webgl");
  worker.onmessage = ({ data }: MessageEvent<Message>) => {
    if (data.id) {
      waiting.get(data.id)?.(data.value);
      waiting.delete(data.id);
      return;
    }
    if (data.size) {
      canvas.style.width = `${data.size[0]}px`;
      canvas.style.height = `${data.size[1]}px`;
    }
    if (data.event && data.event !== "size") onEvent(data.event);
  };
  send("mount", { canvas: offscreen, cfg, opts: { size, dpr: window.devicePixelRatio || 1 } }, [
    offscreen,
  ]);
  return {
    canvas,
    play: () => send("play"),
    pause: () => send("pause"),
    dip: () => send("dip"),
    resize: (px: number) => send("resize", px),
    info: () =>
      new Promise<Info>((ok) => {
        waiting.set(++ids, ok as (value: unknown) => void);
        worker.postMessage({ do: "info", id: ids });
      }),
    destroy() {
      worker.onmessage = worker.onerror = null;
      send("destroy");
    },
  };
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16} ${(n >> 8) & 255} ${n & 255}`;
};

export interface Stage {
  /** The featured movie changed: the light dims softly for a moment. */
  change(): void;
  stop(): void;
}

export function startStage(hero: HTMLElement, card: HTMLElement, box: HTMLElement): Stage {
  const over = new AbortController();
  const { signal } = over;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let machine: ReturnType<typeof mountMachine> | null = null;
  let onScreen = false;
  let started = false;
  let dipTimer: ReturnType<typeof setTimeout> | undefined;
  let drawn = drawnSize();

  box.style.setProperty("--pj-x", `${cfg.offsetX}px`);
  box.style.setProperty("--pj-y", `${cfg.offsetY}px`);

  /** The faint light over the hero (plain CSS, `.throw`). `lens`: the glass inside the box. */
  function castLight(lens: Lens) {
    if (!cfg.throwOpacity || signal.aborted) return;
    const c = card.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const angle = (cfg.angle * Math.PI) / 180;
    const half = cfg.throwSpread / 2;
    // The cone's point lies behind the glass, so at the glass it is as wide as the lens.
    const back = (9 * drawnSize()) / cfg.size / Math.tan((half * Math.PI) / 180);
    // Distances from the end edge: on an Urdu page the machine and its light are mirrored whole
    // (globals.css), so the same numbers hold, measured from the left.
    const rtl = document.documentElement.dir === "rtl";
    const fromEnd = rtl ? b.right - lens.x - c.left : c.right - b.left - lens.x;
    const y = b.top + lens.y + Math.sin(angle) * back;
    const values = {
      lx: `${fromEnd + Math.cos(angle) * back * (rtl ? -1 : 1)}px`,
      ly: `${y - c.bottom}px`,
      near: `${back + 4}px`,
      reach: `${c.width * cfg.throwReach}px`,
      aim: `${90 - cfg.angle}deg`,
      half: `${half}deg`,
      light: rgb(cfg.throwColor),
      "light-gap": rgb(cfg.beamColor),
      throw: String(cfg.throwOpacity),
      dip: String(cfg.dipLevel),
    };
    for (const [k, v] of Object.entries(values)) hero.style.setProperty(`--${k}`, v);
    hero.dataset.throw = "on";
  }

  async function aim() {
    const mine = machine;
    if (mine) {
      const { lens } = await mine.info();
      if (machine === mine) castLight(lens);
    } else if (box.dataset.state === "still") {
      const k = drawnSize() / cfg.size;
      castLight({ x: cfg.stillLens[0] * k, y: cfg.stillLens[1] * k });
    }
  }

  function showStill(reason: string) {
    machine?.destroy();
    machine = null;
    box.dataset.state = "off";
    box.dataset.reason = reason;
    const img = new Image();
    const k = (drawnSize() || cfg.size) / cfg.size;
    img.alt = "";
    img.width = Math.round(cfg.stillFrame[0] * k);
    img.height = Math.round(cfg.stillFrame[1] * k);
    img.onload = () => {
      if (signal.aborted) return;
      box.dataset.state = "still";
      void aim();
    };
    img.src = STILL_SRC;
    box.replaceChildren(img);
  }

  /** The drawing loop runs only while the projector can be seen. */
  function sync() {
    if (onScreen && !document.hidden && drawnSize()) machine?.play();
    else machine?.pause();
  }

  function start() {
    if (started || !drawnSize()) return;
    started = true;
    if (reduced.matches) return showStill("reduced-motion");
    if (weak()) return showStill("device");
    try {
      const mine = mountMachine(drawnSize(), (event) => {
        if (machine !== mine) return; // an answer from one already replaced
        if (event !== "ready") return showStill(event);
        box.dataset.state = "3d";
        delete box.dataset.reason;
        sync();
        void aim();
      });
      machine = mine;
      box.replaceChildren(mine.canvas);
    } catch {
      showStill("no-webgl");
    }
  }

  function restart() {
    machine?.destroy();
    machine = null;
    started = false;
    box.replaceChildren();
    box.dataset.state = "off";
    if (onScreen) start();
  }

  document.addEventListener("visibilitychange", sync, { signal });
  reduced.addEventListener("change", restart, { signal });
  window.addEventListener(
    "resize",
    () => {
      const now = drawnSize();
      if (now === drawn) return void aim();
      drawn = now;
      if (!now) return sync();
      if (machine) {
        machine.resize(now);
        sync();
        void aim();
      } else if (box.dataset.state === "still") showStill(box.dataset.reason ?? "");
      else if (onScreen) start();
    },
    { signal },
  );
  const near = new IntersectionObserver(
    ([e]) => {
      onScreen = e?.isIntersecting ?? false;
      if (onScreen) start();
      sync();
    },
    { rootMargin: "40px" },
  );
  near.observe(box);

  return {
    change() {
      machine?.dip();
      if (!hero.dataset.throw) return;
      hero.dataset.throw = "dip";
      clearTimeout(dipTimer);
      dipTimer = setTimeout(() => {
        hero.dataset.throw = "on";
      }, cfg.dipHold * 1000);
    },
    stop() {
      over.abort();
      near.disconnect();
      clearTimeout(dipTimer);
      machine?.destroy();
      machine = null;
      delete hero.dataset.throw;
      box.dataset.state = "off";
      box.replaceChildren();
    },
  };
}
