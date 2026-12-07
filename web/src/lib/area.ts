/**
 * A cinema's area (ui.md §3.8): the first part of its address ("Packages Mall"), else the
 * city name. Stands in until the API has a real area field (deferred, ui.md §11.6).
 */
export function areaLabel(address: string, cityName: string): string {
  const i = address.indexOf(",");
  const first = (i < 0 ? "" : address.slice(0, i)).trim();
  return first || cityName;
}
