# Cinema Ki Wadi (simple version)

A website that shows which movies are playing at cinemas in Pakistan, with showtimes in
Pakistan time. This is the `tommy` branch: a small version that is easy to read and explain.
[`TOMMY_GUIDE.md`](TOMMY_GUIDE.md) explains every part of it.

| Folder | What it is |
|---|---|
| `scraper/` | Python program that reads the cinemas' websites and saves showtimes in MongoDB |
| `api/` | Express API that reads MongoDB and answers with JSON |
| `web/` | Next.js website that shows the data |
| `shared/` | Lists and data rules used by the scraper and its tests |
| `scripts/` | Small helper programs for the scraper and the database |
| `vendor/` | A download helper that the scraper can use for some sites |

## Run it on your computer

You need Node.js 22 or newer and Python 3.12 or newer. The commands are for PowerShell.

Install once:

```powershell
cd scraper; python -m venv .venv; .venv\Scripts\pip install -e ".[dev]"; cd ..
npm ci --prefix scripts
npm ci --prefix api
npm ci --prefix web
```

**Terminal 1**: a temporary database. Its data is gone when you stop it.

```powershell
cd api; npm run mongo:dev
```

**Terminal 2**: create the indexes and add sample data. The sample shows are for tomorrow.

```powershell
$env:MONGODB_URI_SCRAPER = "mongodb://127.0.0.1:27017"; $env:MONGODB_DB = "moviespk_dev"
node scripts/create_indexes.js
scraper\.venv\Scripts\python scripts\seed_dev.py
```

**Terminal 3**: the API, on http://localhost:4000/api/v1/health

```powershell
cd api; $env:MONGODB_URI_API = "mongodb://127.0.0.1:27017"; $env:MONGODB_DB = "moviespk_dev"; npm run dev
```

**Terminal 4**: the website, on http://localhost:3000

```powershell
cd web; $env:API_ORIGIN = "http://localhost:4000"; npm run dev
```

## Check the code

Run these in `api/` and in `web/`:

```powershell
npm run lint; npm run typecheck; npm test; npm run build
```

Run this in `scraper/`:

```powershell
.venv\Scripts\python -m pytest tests/unit tests/contract
```

## Rules

- Never point the scraper of this branch at the real database.
- Never commit passwords or keys. `.env.example` lists only the names.
- Movie information and posters come from TMDB. *Cinema Ki Wadi uses TMDB and the TMDB APIs
  but is not endorsed, certified, or otherwise approved by TMDB.*

The code has the MIT licence (see [`LICENSE`](LICENSE)). Cinema data, TMDB data and posters
belong to their owners.
