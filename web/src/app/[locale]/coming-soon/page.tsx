import type { Metadata } from "next";
import { MoviesSwitch } from "../../../components/MoviesSwitch";
import { PageHeader } from "../../../components/PageHeader";
import { SoonCard } from "../../../components/SoonCard";
import { releaseDay, soonGroups, weekday } from "../../../features/soon/soon";
import { serverGetOrNull } from "../../../lib/api";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { MAIN_ID } from "../../../lib/site";
import { pktDate } from "../../../lib/time";
import type { ComingSoonMovie } from "../../../lib/types";
import { messagesOf, pagesOf } from "../../../messages";
import { plural } from "../../../messages/format";

/**
 * `/coming-soon` (design.md M34; owner, 2027-01-01): every movie the cinema chains have
 * announced that has no showtimes yet. The next six weeks as posters under their date, the
 * rest as posters under "Later", each with its date on it. The chains and their own dates are on each movie's page. The
 * same for every city: chains announce for all their branches.
 */
export const revalidate = 300;

/** The movies page's grid (MovieGrid.tsx), so posters are the same size on both. */
const GRID =
  "grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/coming-soon">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale).soon;
  return {
    title: t.title,
    description: t.description,
    alternates: alternatesOf(locale, "/coming-soon"),
  };
}

export default async function ComingSoonPage({ params }: PageProps<"/[locale]/coming-soon">) {
  const locale = localeOf(await params);
  const msg = messagesOf(locale);
  const today = pktDate();
  const list = await serverGetOrNull<ComingSoonMovie[]>("coming-soon", revalidate);
  const { groups, later } = soonGroups(list?.data ?? [], today);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader title={msg.soon.title} lead={msg.soon.lead}>
        <MoviesSwitch on="soon" />
      </PageHeader>
      {list === null ? (
        <p className="m-0">{msg.unavailable}</p>
      ) : groups.length + later.length === 0 ? (
        <p className="m-0">{msg.soon.empty}</p>
      ) : null}
      {groups.map((g, i) => (
        <section key={g.date} aria-labelledby={`soon-${g.date}`} className="soon-group">
          <div className="soon-head">
            <h2 id={`soon-${g.date}`} className="soon-day">
              <time dateTime={g.date}>{releaseDay(g.date, today, msg)}</time>
            </h2>
            <p className="soon-sub">
              {weekday(g.date, msg)} · {plural(msg.movieCount, g.movies.length)}
            </p>
          </div>
          <ul data-grid className={GRID}>
            {g.movies.map((m, k) => (
              <SoonCard
                key={m.id}
                movie={m}
                today={today}
                eager={i === 0 && k < 2}
                lcp={i === 0 && k === 0}
              />
            ))}
          </ul>
        </section>
      ))}
      {later.length > 0 ? (
        <section aria-labelledby="soon-later" className="soon-group">
          <div className="soon-head">
            <h2 id="soon-later" className="soon-day">
              {msg.soon.later}
            </h2>
            <p className="soon-sub">{plural(msg.movieCount, later.length)}</p>
          </div>
          <ul data-grid className={GRID}>
            {later.map((m) => (
              <SoonCard key={m.id} movie={m} today={today} flag={releaseDay(m.date, today, msg)} />
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
