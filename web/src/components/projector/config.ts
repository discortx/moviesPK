/**
 * Every tuning value for the hero's 3D projector (design.md §0.6, M22).
 * Angles are screen angles: 0 = right, 90 = straight up, 180 = left. Pixel values are for a
 * projector `size` wide and scale with it on smaller screens.
 */
export const PROJECTOR = {
  size: 140, // drawn width of the machine, CSS px, on wide screens
  /** [smallest viewport width, machine width], widest first; hidden below the last. */
  sizes: [
    [1600, 140],
    [1440, 120],
    [1100, 100],
    [761, 84],
  ] as const,
  offsetX: 2, // from the hero's end edge
  offsetY: 4, // from the hero's bottom edge

  tilt: 20, // how far the head leans back
  lookDown: 25, // camera height
  maxHeight: 158, // tallest the drawn machine may be at full size

  angle: 143, // direction of body, lens and beam: at the middle of the hero
  beamLength: 50,
  beamSpread: 16, // full opening angle of the cone, degrees
  beamOpacity: 0.35,
  beamColor: "#f6cf7a",
  glow: 0.5, // halo around the lens, 0-1

  // The faint light spreading over the hero, under its text and buttons.
  throwOpacity: 0.2, // the owner's value; 0 switches it off
  throwSpread: 35, // full opening angle, degrees, centred on `angle`
  throwReach: 0.85, // fades out completely at this share of the hero's width
  throwColor: "#ffe3a6",

  reelSpeed: 0.9, // radians per second
  animationSpeed: 1,
  particles: 12,

  warmUp: 1.8, // seconds to light up after loading
  dipLevel: 0.35, // light level while the featured movie changes (a soft dim, never a blink)
  dipHold: 0.55, // seconds at that level

  maxFps: 30,
  maxPixelRatio: 2,
  stillFrame: [170, 146] as const, // CSS size of public/projector/still.webp at full size
  stillLens: [44, 39] as const, // where the glass is in that picture
  slowFrameMs: 90, // slower than this on average: show the still picture instead
};
