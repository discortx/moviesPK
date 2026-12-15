import type { ReactNode } from "react";

/**
 * The inner pages' heading (figma-redesign-plan.md, PR 6, "page shell"): a small label, a
 * large title and one line of text. Used by Near me, Search, Status, About, Privacy and the
 * 404 and error pages, inside `<main className="page-shell">`.
 */
export function PageHeader({
  label,
  title,
  lead,
  children,
}: {
  /** A small label over the title; left out when it would only repeat the title. */
  label?: string;
  title: ReactNode;
  lead?: ReactNode;
  /** Actions under the text (the 404 and error pages' buttons). */
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      {label ? <p className="eyebrow">{label}</p> : null}
      <h1 className="page-title">{title}</h1>
      {lead ? <p className="page-lead">{lead}</p> : null}
      {children}
    </header>
  );
}
