// Runs in a background worker, so starting WebGL and drawing never hold up the page. A real
// same-origin file, not a blob: the CSP allows no blob: workers.
import { mount } from "./renderer.js";

let machine = null;

onmessage = ({ data: { do: what, id, args } }) => {
  if (what === "mount") {
    try {
      args.canvas.addEventListener("webglcontextlost", () =>
        postMessage({ event: "context-lost" }),
      );
      machine = mount(args.canvas, args.cfg, {
        ...args.opts,
        onSlow: () => postMessage({ event: "slow" }),
      });
      machine.draw();
      postMessage({ event: "ready", size: machine.cssSize() });
    } catch {
      postMessage({ event: "no-webgl" });
    }
    return;
  }
  if (!machine) return;
  if (what === "destroy") {
    machine.destroy();
    close();
    return;
  }
  const value = machine[what](args);
  if (what === "resize") postMessage({ event: "size", size: machine.cssSize() });
  if (id) postMessage({ id, value });
};
