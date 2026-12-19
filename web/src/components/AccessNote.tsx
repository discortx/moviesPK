/**
 * Who may enter a cinema that is not open to the public, from its optional `accessNote`
 * ("Members and their guests only"). It is shown wherever the cinema is listed, so nobody takes
 * it for a public cinema whose tickets anyone can buy. Public cinemas have no note, and nothing
 * here renders for them.
 */

/** The note as a sentence: one full stop at the end, whatever the stored text has. */
export function accessSentence(note: string): string {
  return `${note.trim().replace(/\.+$/, "")}.`;
}

/** The note above a cinema's programme, in place of the booking reminder. */
export function AccessNotice({ note }: { note: string }) {
  return (
    <p className="notice" role="note">
      <strong>{accessSentence(note)}</strong> This cinema is not open to the public.
    </p>
  );
}

/** The note as a short line on a cinema's card or row. */
export function AccessLine({ note, className }: { note: string; className?: string }) {
  return (
    <span className={className} data-access="">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <span>{accessSentence(note)}</span>
    </span>
  );
}
