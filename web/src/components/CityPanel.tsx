"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CityPicker } from "../features/location/CityPicker";
import { useLocation } from "../features/location/useLocation";

/**
 * Location prompt on the home and city pages (plan §9.3). An explicit choice (the menu or
 * "Use my location") goes to that city's page. A saved location is never a silent redirect:
 * someone who opened a shared /lahore link stays there, with a link to their saved city.
 */
export function CityPanel({ pageCity }: { pageCity: string }) {
  const router = useRouter();
  const { city, source, restored } = useLocation();
  const go = (slug: string) => {
    if (slug !== pageCity) router.push(`/${slug}`);
  };
  const savedElsewhere = restored && source !== null && city.slug !== pageCity;
  return (
    <section aria-label="Your city" className="flex flex-col gap-2">
      <CityPicker onCityChosen={go} />
      {savedElsewhere ? (
        <p className="text-sm">
          Your saved city is {city.name}.{" "}
          <Link href={`/${city.slug}`} className="font-medium">
            Show {city.name}
          </Link>
        </p>
      ) : null}
    </section>
  );
}
