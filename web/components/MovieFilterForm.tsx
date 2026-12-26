import { CITIES } from "@/lib/cities";
import { languageName, type MovieFilters } from "@/lib/movies";
import type { MovieListItem } from "@/lib/types";

interface Props {
  /** The movies before filtering. Their languages and formats are the choices. */
  movies: MovieListItem[];
  city?: string;
  date: string;
  filters: MovieFilters;
}

interface Option {
  value: string;
  text: string;
}

/** Without repeats, A to Z. */
function unique(values: string[]): string[] {
  return [...new Set(values)].sort();
}

/** A normal HTML form: "Show movies" opens /movies?city=...&genre=... */
export function MovieFilterForm({ movies, city, date, filters }: Props) {
  const languages = unique(movies.flatMap((movie) => movie.languages)).filter(languageName);
  const formats = unique(movies.flatMap((movie) => movie.formats));

  // The key makes React build the form again when the address changes.
  const { genre, lang, format, sort } = filters;
  const inUse = Boolean(city || lang || format || sort); // then show the form opened
  return (
    <details className="filters" key={JSON.stringify({ city, date, filters })} open={inUse}>
      <summary className="button light">Filters</summary>
      <form action="/movies">
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="genre" value={genre ?? ""} />
        <Select
          label="City"
          name="city"
          selected={city}
          first="All cities"
          options={CITIES.map(({ slug, name }) => ({ value: slug, text: name }))}
        />
        <Select
          label="Language"
          name="lang"
          selected={lang}
          first="All languages"
          options={languages.map((code) => ({ value: code, text: languageName(code) ?? code }))}
        />
        <Select
          label="Format"
          name="format"
          selected={format}
          first="All formats"
          options={formats.map((name) => ({ value: name, text: name }))}
        />
        <Select
          label="Sort by"
          name="sort"
          selected={sort}
          first="Most cinemas"
          options={[
            { value: "time", text: "Next show" },
            { value: "title", text: "Title" },
          ]}
        />
        <button className="button">Show movies</button>
      </form>
    </details>
  );
}

interface SelectProps {
  label: string;
  name: string;
  selected?: string;
  first: string;
  options: Option[];
}

function Select({ label, name, selected, first, options }: SelectProps) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={selected ?? ""}>
        <option value="">{first}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.text}
          </option>
        ))}
      </select>
    </label>
  );
}
