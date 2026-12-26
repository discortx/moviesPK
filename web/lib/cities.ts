// The cities on the site. The API has the same list in api/src/cities.ts.
export const CITIES = [
  { slug: "lahore", name: "Lahore" },
  { slug: "karachi", name: "Karachi" },
  { slug: "islamabad", name: "Islamabad" },
  { slug: "rawalpindi", name: "Rawalpindi" },
  { slug: "faisalabad", name: "Faisalabad" },
  { slug: "multan", name: "Multan" },
  { slug: "hyderabad", name: "Hyderabad" },
  { slug: "sialkot", name: "Sialkot" },
  { slug: "gujrat", name: "Gujrat" },
  { slug: "sargodha", name: "Sargodha" },
  { slug: "gujranwala", name: "Gujranwala" },
];

export function findCity(slug: string | undefined) {
  return CITIES.find((city) => city.slug === slug);
}
