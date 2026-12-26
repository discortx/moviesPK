/** A row of small rounded labels, such as genres. Empty values are left out. */
export function Chips({ items }: { items: (string | number | undefined)[] }) {
  return (
    <ul className="chips">
      {items.filter(Boolean).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
