# Private screening inventory pilot

Run the full job with MOVIESPK_SEATS_ENABLED=true and MOVIESPK_SEAT_REPORT pointing to a private file. The existing full workflow already sets both values and retains the artifact for 14 days. The v2 report covers all validated listings. Each branch also has pilotScreenings for the first 48 hours, including screenings with no count. No extra fetch is needed.

Use reportedCounts + flagsOnly + unknown to reconcile showtimes. reportedFlags includes any flag accompanying a count. A zero count can mean closed sales. A false Vista flag does not establish availability. Check failedListings separately. The asOf value is the run reference time. The provider update time stays null unless supplied. Dry runs leave showtimeId null because the database movie identity is unavailable.

## Compare an approved export offline

From scraper/ with the package installed, use a local registry copy and sanitized JSON outside the checkout. The comparison reads local files only and writes a private JSON summary to stdout.

~~~sh
python -m moviespk_scraper.services.seat_compare /private/seat-coverage.json example /private/sample.json --registry /private/providers.yml
~~~

All entries in config/seat-providers.yml are disabled. Enable a local entry only after verifying the export permission, branch, ID semantics, inventory scope and refresh interval. An example registry for synthetic data follows.

~~~yaml
example:
  enabled: true
  branches: {"01": cinepax-packages-mall}
  shared_ids: true
  scope: allocation
  refresh_minutes: 60
~~~

Use shared_ids only when the provider uses the exact cinema session IDs. Otherwise set it to false and supply a movies mapping from provider title to reviewed listing title. These matches require an exact screen. Supply language and format when available. Use strings for identifiers and timezone-aware dates. The example timestamps must correspond to the fresh report under test.

~~~json
[{"branch":"01","session":"0002","movie":"Movie","screen":"Hall",
  "starts_at":"2026-12-21T00:30:00+05:00","updated_at":"2026-12-20T18:30:00Z",
  "available":0,"total":10,"held":2,"blocked":1}]
~~~

The comparison accepts numeric inventory only. Include total, held, blocked and sold only when the provider confirms disjoint categories within one scope. Unknown fields are rejected. No raw seat maps, credentials, customer details or booking links belong in these files. The listing report must be less than two hours old. Samples expire after two provider refresh intervals. Inspect rejected counts and compare matching rows by scope and timestamp before interpreting differences. The command never updates the website, database or scheduled scraping.
