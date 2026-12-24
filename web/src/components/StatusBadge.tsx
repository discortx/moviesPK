import type { HealthStatus } from "../lib/types";

/** A cinema's health on /status (plan F9): text first, colour as a second cue. */
const COLOURS: Record<HealthStatus, string> = {
  ok: "bg-seat-available-bg text-seat-available-fg",
  partial: "bg-seat-filling-bg text-seat-filling-fg",
  failed: "bg-seat-soldout-bg text-seat-soldout-fg",
  blocked: "bg-seat-soldout-bg text-seat-soldout-fg",
  drift: "bg-seat-soldout-bg text-seat-soldout-fg",
  unknown: "border border-border text-muted",
};

export function StatusBadge({ status, text }: { status: HealthStatus; text: string }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${COLOURS[status]}`}>{text}</span>
  );
}
