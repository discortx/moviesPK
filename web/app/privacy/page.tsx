import type { Metadata } from "next";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <div className="text-page">
      <h1>Privacy</h1>
      <p>{SITE_NAME} uses no trackers, no cookies and no accounts.</p>

      <h2>Your location stays on your device</h2>
      <p>
        We ask for your location only when you press “Use my location”, and your browser asks your
        permission first. Your browser works out the distances and your nearest city. Your exact
        location is <strong>never sent</strong> to us and is not saved. In the city menu, the button
        opens the page of your nearest city, so we receive the name of that city.
      </p>

      <h2>Who else sees your requests</h2>
      <p>
        The site and its data are served by Vercel. Like any web host, it receives your IP address
        and the address you request, including a search you submit.
      </p>
      <p>
        Poster images load from Cloudflare (a workers.dev address), which receives your IP address
        and the address of this site.
      </p>
      <p>Booking links open the cinema&apos;s own website, which has its own privacy policy.</p>

      <h2>Questions</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </div>
  );
}
