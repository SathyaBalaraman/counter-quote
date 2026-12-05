# Working in this project

A .NET API with a SQLite database, and a React + TypeScript frontend. The task is in `README.md`.

## Where things are

```
backend/CounterQuote.Api/
  Models/        what is stored; one class per table
  Data/          AppDbContext: one DbSet per table
  Migrations/    generated database changes; don't edit by hand
  Controllers/   the API; returns the models directly
  Program.cs     startup; applies migrations, adds two sample jobs
backend/CounterQuote.Api.Tests/   xUnit tests on an in-memory SQLite database
frontend/src/
  api.ts         types and calls to the API
  pages/         one file per screen
  main.tsx       routes
data/app.db      the database, created on first run 
```

The web app runs on port 5173 and the API on 5080. Vite sends `/api` to the API. Try API calls at http://localhost:5080/swagger.

## Commands

| Task | Where | Command |
|---|---|---|
| Run the API | `backend/CounterQuote.Api` | `dotnet run` |
| Run the web app | `frontend` | `npm install`, then `npm run dev` |
| Run the tests | `backend` | `dotnet test` |
| Check the frontend | `frontend` | `npm run build` |
| Change the database | `backend/CounterQuote.Api` | `dotnet tool restore`, then `dotnet ef migrations add <Name>` |

With Docker instead, from the project folder: `docker compose up --build`, `docker compose run --rm api dotnet test ..`, `docker compose run --rm api dotnet ef migrations add <Name>`, `docker compose restart api`. Changes in `frontend/src` show up by themselves. After adding an npm package, run `docker compose up --build` again.

## Changing what gets saved

The database is SQLite, in `data/app.db`. To add a field:

1. Add the property to the class in `Models/`. A required field needs a default value, so existing rows stay valid.
2. Create a migration.
   - Without Docker: stop the API (Windows locks its files while it runs), then from `backend/CounterQuote.Api` run `dotnet tool restore` and `dotnet ef migrations add <Name>`.
   - With Docker: from the project folder run `docker compose run --rm api dotnet ef migrations add <Name>`. No need to stop it.
3. Add the field to the type in `frontend/src/api.ts`, then use it in the screen.
4. Run the tests. They fail if a model change has no migration.
5. Start the API again (`docker compose restart api` with Docker). It applies the migration and keeps saved data.

For a new table: add a class in `Models/`, add a `DbSet` in `Data/AppDbContext.cs`, then do the same. `JobsController` handles only the job itself, so related tables need changes there:

- Reading: replace `FindAsync` with a query that uses `.Include(...)`.
- Updating: `SetValues` skips lists, so add, change and remove the related rows yourself.
- In the related class, keep `JobId` and leave out a `Job` property, which would make the JSON loop.

`PUT` replaces the whole job, so send every field.

## Materials and saved quotation metadata

`GET /api/materials` reads the SQLite material catalogue seeded by the EF migration. Both create and edit load their material options from this endpoint; the jobs API rejects names not present in the catalogue. The catalogue uses names to preserve the existing job contract. There is deliberately no foreign key that would invalidate older jobs with unlisted values. Those jobs remain readable and require an explicit material correction before saving.

`UpdatedDate` is set by the API on successful create/update; older jobs retain null rather than an invented update date. `EstimatedPrice` stores the editor's calculated estimate when a job is saved. The editor and jobs-list fallback both use `quoteCounter` in `frontend/src/rectangleQuote.ts`. An older complete design without a snapshot is labeled Current estimate; incomplete or invalid configurations show Not available. The snapshot is a client-calculated prototype estimate, not an independently priced server invoice.

The listing filters and sorts locally for this small assessment dataset. Search, material, shape, and sort are recorded in URL query parameters. Unknown prices sort after valid prices. For older jobs without an update timestamp, date sorting falls back to creation date while the displayed update date stays Not recorded.

## Regression checks

### PDF estimates

Create and edit include Download PDF. It uses the current editor values and the same quoteCounter function as the on-screen estimate. A valid customer, catalogue material, and geometry are required. Export does not save the job; new/changed designs are labeled Draft. Saved designs are labeled as using current demo rates, so exporting does not imply a historical price guarantee.

PDF generation runs locally in the browser with a lazy-loaded jsPDF module. Noto Sans fonts, including the INR glyph, and their SIL OFL license are bundled under frontend/src/assets/fonts. The document includes customer context, a vector plan, dimensions, options, itemized prices, total, notes, provisional-price conditions, and page numbers. Long notes continue onto additional pages.

To test downloads, extract their text, and render them using Poppler in the disposable test container:

```powershell
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm browser sh -c 'apt-get update -qq && apt-get install -y -qq --no-install-recommends poppler-utils && npm install --prefix /tmp/browser-tests --no-audit --no-fund @playwright/test@1.64.1 && node /tests/pdf.cjs'
```

PDFs, rendered page PNGs, extracted text, and pdf-report.json are written to test-results. Poppler is installed only in that temporary test container.

### Build and application checks

With the normal containers running:

```powershell
docker compose exec -T web npm run build
docker compose exec -T web node src/rectangleQuote.test.mjs
docker compose exec -T web node src/jobListing.test.mjs
docker compose exec -T api dotnet test ..
```

Isolated browser/API tests use a separate Compose project and temporary database, leaving the working database alone. The first run downloads the official Playwright test image. The test container installs pinned test-only packages; they are not application dependencies.

```powershell
docker compose -p counterquote-tests -f docker-compose.test.yml up -d api-test web-test
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm browser
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm browser sh -c 'npm install --prefix /tmp/browser-tests --no-audit --no-fund @playwright/test@1.64.1 @axe-core/playwright@4.11.0 && node /tests/listing.cjs'
```

Reports, accessibility findings, and responsive screenshots are written to `test-results/` (gitignored). To verify restart persistence after the main browser suite:

```powershell
docker compose -p counterquote-tests -f docker-compose.test.yml restart api-test
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm -e RESTART_CHECK=1 browser
```

Stop only the isolated project when finished:

```powershell
docker compose -p counterquote-tests -f docker-compose.test.yml down
```

Never change the database structure by hand; always use a migration.

To look at the data, open `data/app.db` in DB Browser for SQLite (https://sqlitebrowser.org). To start over, stop the app and delete every file in `data` that starts with `app.db`.
