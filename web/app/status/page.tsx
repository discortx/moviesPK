import type { Metadata } from "next";
import { connection } from "next/server";
import { getData } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import type { CinemaStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Status", alternates: { canonical: "/status" } };

const STATUS_TEXT: Record<string, string> = {
  ok: "Up to date",
  partial: "Partly updated",
  failed: "Last update failed",
  blocked: "Blocked by the site",
  drift: "Site changed, fixing",
  unknown: "Not checked yet",
};

export default async function StatusPage() {
  await connection();
  const cinemas = await getData<CinemaStatus[]>("/status");
  return (
    <>
      <h1>Status</h1>
      <p>
        We read each cinema&apos;s website several times a day. If that fails, the last good
        showtimes stay on the site.
      </p>
      <div className="table-box">
        <table>
          <thead>
            <tr>
              <th>Cinema</th>
              <th>State</th>
              <th>Last successful update</th>
            </tr>
          </thead>
          <tbody>
            {cinemas.map((cinema) => (
              <tr key={cinema.id}>
                <td>{cinema.name}</td>
                <td>{STATUS_TEXT[cinema.status] ?? STATUS_TEXT.unknown}</td>
                <td>{cinema.lastSuccessAt ? formatDateTime(cinema.lastSuccessAt) : "Not yet"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
