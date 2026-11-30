import type { HealthStatus } from "../lib/types";

/** A cinema's health on /status (plan F9): text first, colour as a second cue. */
export const STATUS_LABELS: Record<HealthStatus, { text: string; className: string }> = {
  ok: { text: "Up to date", className: "bg-seat-available-bg text-seat-available-fg" },
  partial: { text: "Partly updated", className: "bg-seat-filling-bg text-seat-filling-fg" },
  failed: { text: "Last update failed", className: "bg-seat-soldout-bg text-seat-soldout-fg" },
  blocked: { text: "Blocked by the site", className: "bg-seat-soldout-bg text-seat-soldout-fg" },
  drift: { text: "Site changed, fixing", className: "bg-seat-soldout-bg text-seat-soldout-fg" },
  unknown: { text: "Not checked yet", className: "border border-border text-muted" },
};

export function StatusBadge({ status }: { status: HealthStatus }) {
  const { text, className } = STATUS_LABELS[status];
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${className}`}>{text}</span>;
}
