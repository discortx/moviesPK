/**
 * A filter as a pill (ui.md §3.4): its label and a native `<select>` inside one rounded
 * border, highlighted when a value is chosen. Native, so it works with the keyboard and
 * screen readers on every device, and each choice is a URL change made by the caller.
 */
export function PillSelect({
  id,
  label,
  value,
  active,
  choices,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  active: boolean;
  choices: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  return (
    <div
      className={`flex min-h-11 shrink-0 snap-start items-center gap-1 rounded-full border pl-4 pr-2 text-sm ${
        active ? "border-foreground bg-foreground/5" : "border-control"
      }`}
    >
      <label htmlFor={id} className="text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 cursor-pointer rounded-full bg-transparent px-1 font-medium text-foreground"
      >
        {choices.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}
