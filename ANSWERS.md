# Answers

- **Name:** Sathya B
- **Email** sathyabalaraman00@gmail.com
- **Phone** (optional): +91 7092974093

## 1. What did you need to research, and how did you do it?

- **What I already knew:** From my family’s residential construction business (my father is a contractor and my brother is a civil engineer), I already knew the main factors that affect countertop pricing when buying—edge trimming/profiling, corner rounding, and sink cutouts.
- **What I asked about and looked up:** I checked with my family to verify those details and current local rates, and we visited a local stone store to get real pricing context. For the software workflow, I looked at [StoneGrid USA](https://stonegridusa.com/) (since `stoneapp.com` was not opening) and reviewed the StoneApp overview video for drawing, slab layout, and line-item quoting. For accessible modals and tab/button patterns, I used the [MDN `<dialog>` documentation](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) and the [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/).
- **Slab sizes:** The three slab presets in `2. Slab layout` (`120" × 72"` Standard, `120" × 63"` Quartz, `130" × 78"` Jumbo) were AI-suggested industry presets starting from the `120" × 72"` / `124" × 74"` slab scale shown in the StoneApp overview video, not from a separate supplier datasheet.

## 2. How did you decide what to charge for, and how?

A local stone store explained standard countertop measurement practices and that every stone has a different price. To keep quoting manageable without building a full per-SKU price matrix, I grouped stones into 3 tiers (**Budget**, **Mid-range**, and **Premium**) using an average per-sq-ft rate in each tier:

| Tier | Material (₹/sq ft) | Fabrication (₹/sq ft) | Installation (₹/sq ft) | Base total (₹/sq ft) |
|---|---:|---:|---:|---:|
| Budget | ₹80 | ₹10 | ₹20 | ₹110 |
| Mid-range | ₹130 | ₹15 | ₹25 | ₹170 |
| Premium | ₹200 | ₹10 | ₹20 | ₹230 |

- **3 quality tiers:** Keeps pricing simple by averaging stone price ranges into Budget, Mid-range, and Premium; the trade-off is that a customer cannot price one specific stone colour or slab SKU individually.
- **Edges & backsplash per linear foot:** `Eased` (₹0/ft), `Bevel` (₹50/ft), `Bullnose` (₹100/ft), and 4" Backsplash (₹65/ft) scale with perimeter length rather than surface area.
- **Cutouts & corners as flat rates:** `Drop-in` (₹500), `Undermount` (₹1,000), `Cooktop` (₹1,500), rounded corners (₹150/corner with configurable radius), and optional site template (₹450) reflect fixed per-opening / per-visit shop work, alongside optional Discount (%) and GST (%) with a 50% deposit summary.

## 3. How did you use AI? Where did it help, and how did you lead it?

I used **Codex, Gemini, and Claude** as implementation and UX partners while leading the product decisions:
- **Where I led:** Moved the Home screen from a dense 9-column table to a 2-column visual card grid with 10-per-page pagination, simplified the header and card metadata, switched the editor to a 2-column 3-tab workbench (`Plan view`, `Slab layout`, `Quote summary`), and pushed for direct plan interactions (drag-to-resize sides, 2D draggable cutouts, independent leg widths, outer/inside corner radiuses, and freehand `Custom` polygons).
- **Where I rejected/corrected AI:** The AI initially clustered too much data and muted gray fills inside the Home cards—making card sections blend into the gray page background—and squeezed the editor into 3 narrow columns. I rejected that clustered layout, kept cards solid white with clear data separation, and moved to the 2-column 3-tab workbench.
- **How I verified the maths:** I cross-verified area, edge, corner, cutout, discount, GST, and deposit calculations by hand against the UI. `frontend/src/rectangleQuote.test.mjs` and `frontend/src/jobListing.test.mjs` cover Rectangle/L/U areas, edges, corners, and listing filters/sorts; `Custom` polygon Shoelace area, `slabLayout`, `backsplashQuote`, and `Discount`/`GST` were checked by hand rather than automated unit tests.

## 4. What would you ask an industry expert to check or improve this?

- Material thickness (**2 cm vs 3 cm**) is not modelled in the app—should thickness change the base per-sq-ft rate, edge profiling rate, or handling/installation assumptions?
- Should material pricing be driven by **gross slab count + waste %** rather than net countertop square footage when a layout crosses from 1 slab to 2 slabs?
- Should mitered/waterfall edges, overhang allowances, and seam placement be modelled explicitly on the drawing and slab layout?

## 5. What did you leave out, and what would you work on next?

- **Left out:** Multi-user authentication, real slab inventory photos, multiple cutouts on a single top, post-quote shop stages (*Template → Fabrication → Install*), and full keyboard alternatives for pointer-only canvas interactions (drag-to-resize handles, draggable sink/cooktop cutouts, and freehand `Custom` polygon drawing/vertex dragging).
- **Next:** Add numeric coordinate/vertex inputs for `Custom` shapes and arrow-key nudging for handles and cutouts, support multiple cutouts per countertop, add per-stone/thickness pricing, and add a `<nav>` landmark if a second top-level page (such as Materials) is introduced.

## How to run it

Prerequisites: **Docker Desktop** (or Docker Engine with Compose), with ports **5080** (API) and **5173** (web) free.

```powershell
cd counter-quote
docker compose up --build
```

The first `docker compose up --build` can take several minutes while .NET and npm packages are restored. Once running, open **http://localhost:5173** (API Swagger is at **http://localhost:5080/swagger**).

To stop the containers while keeping your SQLite database (`./data/app.db`):

```powershell
docker compose stop
```

*(Avoid `docker compose down -v` unless you want to remove containers, networks, and any anonymous Docker volumes; `./data/app.db` is bind-mounted on the host.)*

## What we should know to evaluate it

### What to try first
1. On **Your jobs** (`/`), switch between **All jobs / Quoted / Drafts**, search by customer name or `#ID`, open **Filters**, and test **PDF**, **Duplicate**, and **Delete** (with confirmation) on cards.
2. Click **+ Create job**, drag side handles or click dimension labels (`ft / in` or `m`) on **1. Plan view**, toggle **Equal depth across all legs** on L/U shapes, click any outer or inside corner (`C1`–`Cn`) to set a custom radius, and add/drag a **Sink** or **Cooktop** cutout.
3. Select **Custom** in **Shape & dimensions** to draw a polygon on the `12 ft × 8 ft` snap grid (with 90°/45° angle lock) and drag vertices after closing.
4. Switch to **2. Slab layout** (try different slab size presets) and **3. Quote summary** (toggle 4" backsplash, site template, discount, GST, and click **Download PDF**).

### Accessibility
- **Supported:** Skip link (`#main`), `:focus-visible` outlines on interactive controls, native `<dialog>` modals for Delete and Unsaved Changes with `Escape` handling, `aria-pressed` on workspace/unit/status tabs, `aria-current="page"` on pagination, and keyboard-focusable edge (`E1`–`En`) and corner (`C1`–`Cn`) targets.
- **Not yet supported:** There is no `<nav>` landmark in the header (the single `Jobs` link was removed), SVG drag handles/cutouts/freehand drawing and vertex dragging are pointer-only, clickable SVG dimension text labels lack `tabIndex`/`Enter` handlers, `.job-card` wraps nested interactive buttons inside a `tabIndex={0}` container, and `.filter-popover` does not trap/restore focus on close.

### Tests & build status
- Verified passing in Docker:
  - `docker compose exec -T web npm run build` (`tsc --noEmit && vite build` — built in 6.35s, 0 errors)
  - `docker compose exec -T web node src/rectangleQuote.test.mjs` (all counter, edge, corner, and sink checks passed)
  - `docker compose exec -T web node src/jobListing.test.mjs` (all job listing checks passed)
  - `docker compose exec -T api dotnet test ..` (40 / 40 xUnit tests passed)
- `frontend/tests/e2e.cjs` and `frontend/tests/listing.cjs` were updated for the new card layout, `Filters` popover, and empty states (`frontend/tests/pdf.cjs` and `webkit.cjs` were not modified). The isolated Playwright + axe-core container suite was not run; to run it:

```powershell
# Build & unit tests
docker compose exec -T web npm run build
docker compose exec -T web node src/rectangleQuote.test.mjs
docker compose exec -T web node src/jobListing.test.mjs
docker compose exec -T api dotnet test ..

# Isolated Playwright + axe-core tests
docker compose -p counterquote-tests -f docker-compose.test.yml up -d api-test web-test
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm browser
docker compose -p counterquote-tests -f docker-compose.test.yml run --rm browser sh -c 'npm install --prefix /tmp/browser-tests --no-audit --no-fund @playwright/test@1.64.1 @axe-core/playwright@4.11.0 && node /tests/listing.cjs'
```

## Screenshots

![Home page job cards and filters](docs/screenshots/01-home-job-cards.png)

![Plan view with countertop shape and sink cutout](docs/screenshots/02-plan-view-shape-sink.png)

![Slab layout and quote summary](docs/screenshots/03-slab-layout-quote-summary.png)
