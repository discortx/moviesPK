import type { SeatStatusValue } from "../lib/types";
import { asOfLabel } from "../lib/time";

/**
 * Seat badge (plan §9.3, §10.6): `available | filling | sold_out` show text, colour and
 * "as of HH:MM PKT" (never colour alone). `unknown` renders nothing: it is never shown or
 * filtered as sold out; the cinema row says "Seat status not available" instead.
 */
const LABELS: Record<Exclude<SeatStatusValue, "unknown">, { text: string; className: string }> = {
  available: { text: "Seats available", className: "bg-seat-available-bg text-seat-available-fg" },
  filling: { text: "Filling fast", className: "bg-seat-filling-bg text-seat-filling-fg" },
  sold_out: { text: "Sold out", className: "bg-seat-soldout-bg text-seat-soldout-fg" },
};

export function SeatBadge({ status, asOf }: { status: SeatStatusValue; asOf?: string }) {
  if (status === "unknown") return null;
  const { text, className } = LABELS[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${className}`}
    >
      {text}
      {asOf ? <span className="font-normal">· {asOfLabel(asOf)}</span> : null}
    </span>
  );
}
