import Link from "next/link";

export interface Choice {
  text: string;
  href: string;
  selected: boolean;
}

/** A row of links where one is selected. Used to choose a city or a day. */
export function LinkRow({ label, choices }: { label: string; choices: Choice[] }) {
  return (
    <nav className="link-row" aria-label={label}>
      {choices.map((choice) => (
        <Link
          key={choice.href}
          href={choice.href}
          aria-current={choice.selected ? "true" : undefined}
          scroll={false}
        >
          {choice.text}
        </Link>
      ))}
    </nav>
  );
}
