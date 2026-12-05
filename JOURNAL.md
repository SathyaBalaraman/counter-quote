# Countertop assessment development journal

This journal records the work and decisions behind the assessment, including AI assistance. It is intended to support an accurate interview walkthrough and the final ANSWERS.md. Entries distinguish completed work, proposed approaches, and checks still needed.

## 3 December 2026 — Understanding the brief

**Candidate contribution:** Supplied the assessment and project context, clarified that the immediate goal was to understand the starter and plan the work rather than have AI implement it, and identified a same-day deadline.

**AI assistance:** Read the starter source and explained the task, architecture, possible implementation scope, and tradeoffs.

**Findings:** The required product is a countertop drawing and estimating tool for a shop. The minimum is rectangle, L, and U layouts, pricing factors such as material, edges, corners, and sinks, and a researched price model. Arbitrary angles, bumpouts, and freehand drawing are optional. The brief explicitly prioritizes a few well-executed features and asks for reasoning and research.

**Status:** Brief reviewed. Feature suggestions below are proposals, not candidate implementation claims.

## 3 December 2026 — Starter code review

**AI assistance:** Inspected the React pages, API client, routing, Vite configuration, backend model, controller, database setup, tests, Docker configuration, and submission instructions.

The starter contains:

- A React and TypeScript frontend using Vite, React Router, and TanStack Query.
- A jobs list, a customer/material creation form, and a job detail placeholder.
- A .NET API with list, read, create, and update operations.
- SQLite persistence through Entity Framework migrations.
- Two backend tests covering creation and updates.

The starter does not yet provide drawing, editable dimensions, area calculation, or a quote interface. The existing update API is available for a future editor. No running-app verification was completed during this review.

## 3 December 2026 — Setup clarification

**Candidate contribution:** Asked whether Docker runs the frontend, backend, and database together.

**AI assistance:** Reviewed docker-compose.yml and explained that Docker Compose defines frontend and backend services. SQLite runs through the backend rather than as a separate database service. The data folder is mounted so saved jobs survive container restarts.

**Expected entry points:** Frontend at http://localhost:5173 and backend at http://localhost:5080. Run docker compose up --build from the repository root with Docker Desktop running. Do not also run the local development processes.

**Status:** Configuration explained; container startup has not been verified in this session.

## 3 December 2026 — Pricing research

**AI assistance:** Searched publicly available countertop pricing information and identified pricing units and inclusions to investigate.

Sources discussed:

- [Home Depot countertop installation cost guide](https://www.homedepot.com/services/c/cost-install-countertops/6228e49a9): standard edges are included in its square-foot pricing; useful for checking what a base rate includes.
- [Top Marble and Granite cost guide](https://www.tmgstonedesign.com/guides/countertop-costs): discusses installed square-foot pricing and additional edge and cutout costs.

**Proposed model:** Billable area multiplied by an installed material rate, plus selected exposed-edge upgrades by linear foot, sink cutouts by item, and selected outside corner upgrades by item.

**Questions still requiring a decision:** Which market and currency to use; what installation includes; whether cutout area remains billable; which corners incur a charge; and whether minimum charges or slab yield should be modeled. Sample rates must be labeled as assumptions rather than represented as a real shop price list.

**Attribution:** This research was gathered by AI. Candidate review of the sources and acceptance or revision of the model are still to be recorded.

## 3 December 2026 — Early AI implementation and scope correction

AI initially interpreted the brief as an instruction to implement the product and started a pricing helper and design persistence changes. The candidate then explicitly instructed AI to stop writing code and requested explanation and planning instead.

At the latest source inspection:

- frontend/src/quote.ts exists as an AI-generated draft and is not imported by the current UI.
- frontend/src/api.ts and the backend Job model show their original fields.
- No new database migration exists.
- An attempted Entity Framework tool restore failed because the NuGet service index could not be loaded.

The draft helper includes polygon geometry, exposed-edge lengths, sample rates, validation, and quote line items. It is not a completed or verified feature and should not be presented as candidate-authored work. Its arbitrary dimension limits and sample prices require review before adoption.

## Calculation notes to verify before implementation

These are planning notes, not completed tests. For uniform countertop depth d, overall width W, and overall return extent H, with dimensions in inches:

- Rectangle area: W × d / 144 square feet.
- L area: [W × d + (H − d) × d] / 144 square feet.
- U area: [W × d + 2 × (H − d) × d] / 144 square feet, assuming two equal returns and W greater than 2d.
- Exposed edge length: sum only selected segment lengths, then divide inches by 12 for linear feet.

The return formulas subtract the top strip from each return to avoid counting corner overlaps twice. They do not support unequal leg depths or arbitrary angles.

Worked examples for W = 120, H = 84, and d = 24 inches:

- Rectangle: 120 × 24 / 144 = 20 square feet.
- L: [120 × 24 + 60 × 24] / 144 = 30 square feet.
- U: [120 × 24 + 2 × 60 × 24] / 144 = 40 square feet.

These hand calculations provide expected results for future checks; no automated verification has yet been recorded. The AI draft uses polygon area instead of separate shape formulas. Both approaches should agree on these examples.

## Proposed scope for the remaining assessment

The AI recommended prioritizing three dimension-driven shapes, a live drawing, an itemized estimate, and saving and reopening the complete design. Selectable exposed edges were proposed as a useful differentiator because they connect visible geometry to fabrication cost. A print-friendly estimate is optional after the core workflow works.

Suggested deferrals include freehand geometry, 3D, slab nesting, authentication, payments, and large material catalogs. The candidate has not yet confirmed these scope decisions.

## Proposed sprint from setup to handover

The candidate requested a complete sprint plan. The following four-hour schedule is proposed; none of these milestones is marked complete by its inclusion here. Record actual outcomes and scope changes as work proceeds.

| Elapsed time | Phase | Deliverable and completion check |
| --- | --- | --- |
| 0:00–0:20 | Setup and baseline | Start Docker, open frontend and API, create and reopen a starter job, capture baseline. |
| 0:20–0:40 | Research and decisions | Candidate reviews pricing sources, selects currency and sample rates, defines inclusions, measurement conventions, and editor layout. |
| 0:40–1:35 | Drawing and geometry | Rectangle, L, and U presets with editable dimensions and labels; invalid layouts explained; areas agree with hand calculations. |
| 1:35–2:15 | Pricing and configuration | Material, edge, corner, and sink controls update an itemized estimate; exposed-edge selection connects drawing to linear-foot charges. |
| 2:15–2:45 | Persistence | Save complete design through API and SQLite with a migration; reopening and refreshing retain all selections; existing jobs still open. |
| 2:45–3:10 | Usability and integration | Clear save state, loading and error feedback, keyboard focus, usable layout at laptop and narrower widths; candidate completes a full workflow. |
| 3:10–3:35 | Verification | Run frontend build and backend tests, check known geometry examples and pricing changes, verify persistence across restart; record failures and fixes. |
| 3:35–4:00 | Handover | Complete ANSWERS.md, capture 2–3 screenshots, package without dependencies/build outputs, run from a fresh extraction, upload using the employer link. |

Scope freeze: no new features after 2:45. If behind, cut print/export and visual extras first. Retain the three shapes, dimension validation, material/edge/corner/sink pricing, itemized estimate, and saved designs. Freehand drawing, arbitrary angles, 3D, slab optimization, authentication, and payments are deferred.

Candidate ownership checkpoints: approve scope and pricing assumptions, verify hand calculations, perform the end-to-end usability walkthrough, and review final answers. AI may assist with research, implementation when explicitly authorized, debugging, tests, and documentation; attribute actual work as it occurs.

## Phase 1 verification reported by the candidate

The candidate confirmed that the requested startup and baseline checks are working: Docker startup, frontend access, creating the Baseline test job with Quartz, retaining the job after a page refresh, and Swagger access.

**Candidate contribution:** Ran the starter and personally verified these checks.

**AI assistance:** Provided the setup checklist and recorded the reported results. AI did not independently execute or observe these checks.

**Status:** Basic setup and save/refresh checks passed according to the candidate. Persistence across a container restart and baseline screenshots have not yet been explicitly confirmed.

## Journal maintenance

## Finalized create and edit workflow

**Candidate contribution:** Proposed keeping a full create-job screen with customer name, material, shape, custom measurements, and live pricing, followed by a saved details screen that supports editing. Asked whether the assessment required drawing and pricing to appear only in details, and requested a comparison before finalizing the flow.

**AI assistance:** Compared a minimal creation form, a complete create editor, and an unsaved editor that saves in place. Checked README.md, DEVELOPMENT.md, ANSWERS.md, and the journal. No document restricts shape selection or pricing to details; README.md explicitly leaves how the app works to the candidate. The details placeholder is a starting suggestion rather than a requirement.

**Final decision:** Jobs list (/) -> full create editor (/jobs/new) -> Save job -> saved details/edit (/jobs/:id). Opening an existing job goes directly to its saved editor.

Both create and edit will share one editor component with customer name, material, rectangle/L/U selection, dimensions, live drawing, exposed-edge selection and finish, corner upgrades, sink options, and an itemized live estimate. Create uses defaults and creates a record; edit loads saved values and updates the existing record. Saving is explicit, with validation and save feedback. Leaving a changed editor should warn about unsaved changes. Initial scope is one countertop per job.

**Reason:** Users can design and inspect the estimate before creating a saved job. Shared controls keep create and edit consistent and avoid duplicate implementation. This decision supersedes the earlier suggestion to move all design work exclusively into details.

**Status:** Workflow finalized in conversation; implementation has not started under this decision.

## Next research questions

Before implementation, decide the target market, currency and measurement units; base-rate inclusions; material rates; standard versus upgraded exposed edges; outside corner upgrade rules; sink cutout charges and billable area; and exclusions such as tax, plumbing, removal, and slab yield. Separate sourced practices from prototype assumptions and record exact rate provenance.

AI rechecked the [Home Depot cost guide](https://www.homedepot.com/services/c/cost-install-countertops/6228e49a9/) and found standard edges included in its square-foot pricing. Its [installation service page](https://www.homedepot.com/services/c/countertop-installation/6228e49a9) lists removal and plumbing disconnect/reconnect as additional services. These inclusions belong to that provider and should not be generalized to all shops.

## Candidate pricing decisions for the India prototype

**Candidate contribution:** Selected India, INR, and feet/inches inputs. Supplied the following provisional quality tiers and fabrication/installation figures in tier order. Requested rough upgrade charges for now and later price finalization. Confirmed cutout area remains billable and requested no additional exclusions/features for now.

| Quality tier | Candidate label | Base rate per sq ft | Fabrication figure | Installation figure |
| --- | --- | --- | --- | --- |
| Budget | Grey and Tiles | INR 80 | 10 | 20 |
| Mid-range | Brown and Multicolor | INR 130 | 15 | 25 |
| Premium | Black and White | INR 200 | 10 | 20 |

**Pending clarification:** Are fabrication and installation figures additional INR per sq ft, or already included in the base rates? If additional per sq ft, the combined rates would be INR 110, 170, and 230 per sq ft. Standard edges are provisionally interpreted as included. Corner and sink cutout upgrade charges remain provisional and unspecified. The candidate's billable-area response is interpreted as retaining sink cutout area; confirm if needed when defining sink options.

**AI assistance:** Organized the supplied figures and identified ambiguity in rate units and inclusions. These are candidate-provided prototype assumptions, not verified Indian market prices. Earlier US sources provide background only and do not substantiate these INR rates. Material choices versus quality tiers also remain to be resolved; color labels should not imply universal material quality rankings.

## Confirmed pricing and editor foundations

The candidate confirmed that fabrication and installation are additional charges per square foot. Combined area-based rates are therefore Budget INR 110, Mid-range INR 170, and Premium INR 230 per sq ft. Keep material, fabrication, and installation visible as separate estimate lines even when showing a combined rate.

The candidate confirmed Granite, Quartz, and Marble as material choices, with Budget, Mid-range, and Premium available for each. Under the current simplified model the quality tier determines the rates; changing only the material name does not change the price. This is a prototype assumption rather than a market claim.

The candidate requested that the jobs list display material name without quality tier. Tier selection and its pricing belong in create and details/edit.

The candidate approved the measurement approach: rectangle length and depth; L/U overall width, return lengths, and shared depth, with labels on the drawing. Unequal U return lengths will need explicit geometry support; the existing AI draft only models equal returns and is not an approved implementation.

The candidate agreed to proceed with basic edge, corner, and sink options and an editor sketch. Specific option names and provisional upgrade amounts have not yet been supplied or approved; no sketch has yet been reviewed. Next step is a simple editor wireframe and provisional option table before application implementation.

## Approved provisional upgrade options

The candidate approved the following AI-proposed demo charges. These supersede the earlier pending status for option names and amounts and are not verified Indian market prices.

| Category | Option | Additional charge |
| --- | --- | --- |
| Edge | Standard eased | Included |
| Edge | Bevel | INR 50 per exposed linear ft |
| Edge | Bullnose | INR 100 per exposed linear ft |
| Outside corner | Standard | Included |
| Outside corner | Selected rounded upgrade | INR 150 per corner |
| Sink cutout | None | INR 0 |
| Sink cutout | Drop-in | INR 500 each |
| Sink cutout | Undermount | INR 1000 each |

Approved rules: one edge profile applies to all selected exposed edges; upgrades apply only to selected outside corners; initially allow one sink cutout per countertop; retain cutout area in billable area; show charges separately in the estimate.

**Candidate contribution:** Reviewed and approved the proposed provisional options and rules.

**AI assistance:** Proposed the option table and recorded approval. No application implementation was performed in this step. The next proposed implementation milestone is the shared create/edit editor with rectangle dimensions, a live drawing, and the area-based estimate, followed by L/U geometry and upgrades. The earlier instruction not to write application code remains in effect until the candidate requests implementation.

## Reverted AI application code

At the candidate's request, removed the unused AI-generated frontend/src/quote.ts. Checked frontend/src/api.ts and backend Models/Job.cs against the starter content read earlier in this session; both already contained their original fields. Only the original migration and snapshot were present. No other application code edits were made by AI in this session. Journal documentation was retained. This entry supersedes earlier statements that the draft helper remains present.

## First implementation slice — rectangle and live estimate

**Candidate contribution:** Explicitly requested implementation of customer name, material and quality selection, length/depth in feet and inches, a live labeled rectangle, area, and separate material/fabrication/installation charges. Supplied the expected Budget example: 10 ft by 2 ft, 20 sq ft, INR 1600 + 200 + 400 = INR 2200.

**AI assistance:** Implemented the requested create-screen slice in frontend/src/pages/NewJobPage.tsx, added calculation and measurement helpers in frontend/src/rectangleQuote.ts, appended styles in frontend/src/index.css, and added executable calculation checks in frontend/src/rectangleQuote.test.mjs. Preserved the starter design and backend schema.

**Behavior:** Defaults to the candidate's 10 ft by 2 ft Budget example. Drawing preserves proportions and scales to fit. Feet must be nonnegative whole numbers; inches can use two decimal places from 0 through 11.99; each total dimension must be positive. Invalid input hides the estimate and drawing and disables saving. Rates follow the approved tiers, independent of material name. Line amounts round to paise using unrounded area, and total sums the rounded lines. Standard eased edges and no upgrades are included in this slice.

**Verification:** Ran docker compose exec -T web npm run build successfully (TypeScript and Vite). Ran docker compose exec -T web node src/rectangleQuote.test.mjs successfully, checking 20 sq ft, Budget line amounts and INR 2200 total, Mid-range INR 3400, Premium INR 4600, fractional inches, invalid inputs, and total consistency. Docker commands required elevated access to the local engine pipe. Browser appearance and manual interaction have not yet been independently verified by AI or reported by the candidate for this slice.

**Limitations:** Existing save behavior still stores only customer and material, with an explicit notice and button label. Quality, dimensions, and estimate do not persist yet; saved details still use the starter placeholder. No L/U, edge selection, corner upgrades, or sink cutouts were added. Next candidate check: open /jobs/new, inspect the default INR 2200 estimate, change dimensions/quality, try invalid inputs, and review the layout.

## Rectangle design persistence and shared editor

**Candidate contribution:** Requested API and database implementation after confirming the first slice only saved customer and material.

**AI assistance:** Added Quality, LengthInches, and DepthInches to the backend Job model and frontend API types. Configured Budget as the database default for quality and generated AddRectangleDesign with EF tooling. Extracted the rectangle form into frontend/src/components/CounterEditor.tsx for reuse by create and saved details/edit. Connected create and update mutations, cache updates, save feedback, and retry feedback for loading errors. Added backend persistence, validation, and legacy-migration tests; extended measurement conversion checks.

**Storage decisions:** Store dimensions in total inches, converting to feet/inches for editing. Keep area and price derived from dimensions and the current demo rate table rather than storing duplicate totals. This means later rate changes can change a reopened estimate; historical quote price snapshots remain future work. Existing records retain their data, gain Budget quality, and have null dimensions. The editor explains that its default rectangle is only a starting point for these older jobs. Both dimensions must be supplied together; API ranges permit 0.01 through 12,000 inches. Frontend uses the same limits. The bound is a prototype input guard, not a fabrication limit.

**Verification:** Frontend TypeScript/Vite production build passed. Rectangle calculation and feet/inches round-trip checks passed. All five backend tests passed, including create/update across separate database contexts, invalid design validation, and migrating an original-schema database containing an existing job. Restarted the API to apply the additive migration. An elevated local HTTP GET confirmed the API responds with the new design fields. A first sandboxed HTTP attempt failed to connect; elevated access succeeded. Browser save/edit/refresh interaction still requires manual verification.

**Current scope:** Rectangle quality and measurements now persist through create and edit. No shape selector, L/U geometry, edge/corner/sink options, or historical price snapshots were added. This entry supersedes the earlier first-slice limitation that only customer and material save. Navigation-away confirmation remains pending.

## L and U shapes with saved return dimensions

**Candidate contribution:** Explicitly requested adding the proposed L/U milestone after the rectangle persistence work.

**AI assistance:** Added Rectangle/L/U selection to the shared editor, conditional left/right return inputs, scaled polygon drawings with dimension labels, shape-specific validation, and overlap-safe area calculations. Added Shape, LeftReturnInches, and RightReturnInches to the API/model, configured Rectangle as the database default, and generated the additive AddCounterShapes EF migration. Existing jobs remain rectangles. Shape changes save only relevant returns, clearing obsolete values when switching back to a rectangle or L.

**Measurement decisions:** Overall width spans the top strip. Each return runs from the outside back edge to its leg end and includes the shared strip. All legs share one depth. U returns may differ. Area equals top-strip area plus each return extension beyond that strip, avoiding overlap. Reject legs not extending beyond depth and U widths that do not leave a positive opening. These checks concern layout geometry, not certified fabrication clearances.

**Verification:** Frontend TypeScript/Vite build passed. Geometry checks passed for Rectangle 20 sq ft / INR 2200, L 30 sq ft / INR 3300, equal-return U 40 sq ft / INR 4400, and unequal-return U 36 sq ft / INR 3960 at Budget rates. Compared formula results against independently calculated polygon shoelace areas. Checked invalid layouts and retained prior measurement/price tests. All 12 backend tests passed, including L/U create/reopen, switching back to rectangle, legacy migration defaults, and invalid layout validation. The first backend run had five test-data binding failures because integer InlineData values could not bind to nullable doubles; corrected the literals and reran successfully. Restarted API to apply the migration. Browser visual and manual save/refresh checks remain to be performed.

**Next:** Candidate checks all three shapes in the browser, saves/reopens an unequal-return U, and verifies invalid layout feedback. Edge/corner/sink upgrades remain unimplemented.

## Exposed edges and finish pricing

**Candidate contribution:** Approved implementing the exposed-edge milestone, including drawing selection, checkbox alternatives, finish prices, estimate quantities, and persistence.

**AI assistance:** Added numbered selectable boundary segments to the SVG drawing and matching checkboxes. Drawing segments support click, Enter, and Space with pressed-state labels and focus styling. Selected edges use a thick solid stroke; unselected edges are dashed. Added one finish selector for all exposed edges, a selected linear-foot quantity, and an itemized edge charge. Added EdgeFinish and ExposedEdgeMask to the API/model and generated AddExposedEdges. Restarted the API to apply it.

**Decisions:** Default to no selected edges and included Eased finish. Bevel is INR 50 per exposed linear ft and Bullnose INR 100. Segment lengths derive from the current polygon, so dimension changes update charges. Changing shape clears selections to avoid transferring edge numbers to different physical boundaries. Edge numbering follows the polygon clockwise from its top edge. Persist selection as a bit mask with one bit per segment; validate that bits belong to the selected shape. Legacy jobs default to Eased and zero selection, preserving their previous totals. Rates remain provisional prototype assumptions.

**Verification:** Frontend TypeScript/Vite build passed. Geometry/pricing checks passed, including a 10 ft Bevel edge adding INR 500 to the INR 2200 base (INR 2700 total), all-edge Bullnose, no selection, included Eased, resizing, L inner edges, and unequal U edge lengths. All 18 backend tests passed, covering migration defaults, edge create/update/reopen, invalid profile names, negative masks, and out-of-shape selections as well as previous checks. Browser click, keyboard, and save/refresh interaction still require manual verification.

**Next:** Candidate selects edge 1 on the default rectangle with Bevel, expects INR 2700, then saves and refreshes to confirm restoration. Corner upgrades and sink cutouts remain pending.

## Rounded outside corner upgrades

**Candidate contribution:** Requested implementation of outside-corner selection and INR 150 per-corner charges after reviewing the proposed milestone and INR 3000 example.

**AI assistance:** Added eligible C markers to the drawing with click/Enter/Space selection and matching checkboxes, filled selected markers, selected-corner count, and a separate estimate line. Added RoundedCornerMask to the frontend API type and backend Job model and generated the additive AddRoundedCorners migration. Shape changes clear corner selections along with edge selections. Restarted the API to apply the migration.

**Geometry and storage decisions:** Detect outside corners from positive polygon turns in the current clockwise screen-coordinate vertex order. Rectangle has four eligible vertices, L has five, and U has six; concave inside vertices are excluded. Persist selected vertex indices as a bit mask. The API rejects inside, out-of-shape, negative, or unmeasured selections. Old jobs default to no upgrades. Markers are schematic; an actual radius and adjusted contour are not modeled. Billable area and edge lengths continue to use the original polygon.

**Verification:** Frontend TypeScript/Vite build passed. Calculation checks passed for outside-corner indices, zero and all selections, excluding inside vertices, per-corner charges, and the combined INR 2200 base + INR 500 Bevel + INR 300 corners = INR 3000 example. All 26 backend tests passed, including create/reopen/clear selections for each shape, invalid inside/nonexistent selections, legacy defaults, and previous cases. Browser appearance, keyboard interactions, and save/refresh still require manual checks.

**Next:** On the default Budget rectangle, choose edge 1 with Bevel and corners C1/C2; expect INR 3000. Save and refresh to confirm restoration. Sink cutouts remain the next implementation milestone.

## Sink cutouts with placement and persistence

**Candidate contribution:** Requested implementation of sink cutouts after the proposed None/Drop-in/Undermount milestone, retained billable area, and INR 4000 combined example.

**AI assistance:** Added a sink type selector, editable cutout width/depth and offset from the left edge (all in inches), a scaled dashed cutout in the drawing, fit feedback, and a separate estimate line. Added SinkType, SinkWidthInches, SinkDepthInches, and SinkOffsetInches to API/model, configured None as the database default, and generated AddSinkCutout. Restarted API to apply the migration.

**Scope and decisions:** One rectangular cutout on the top run for all shapes, centered front to back, default size 30 by 18 inches. User can adjust its left offset. None costs INR 0, Drop-in INR 500, Undermount INR 1000. Entire gross countertop area stays billable; charges cover the cutout, not sink supply or plumbing. A 1-inch border is a prototype fit guard, explicitly not a verified fabrication standard. Reject missing/nonpositive dimensions or placements outside this inset top run. Invalid placement hides the estimate and disables saving, while retaining the countertop drawing for context. Switching to None sends null cutout dimensions; shrinking the countertop revalidates the placement. Existing jobs default to None with no cutout data.

**Verification:** Frontend TypeScript/Vite build passed. Calculation checks passed for both cutout charges, no cutout, exact clearance boundaries, missing/nonfinite/negative or zero values, excessive dimensions, shrinking the countertop, unchanged gross area, and INR 4000 combined example. All 36 backend tests passed, including cutout create/reopen/edit/removal on Rectangle/L/U, invalid placement and type validation, legacy migration defaults, and prior cases. Browser visual inspection and manual save/refresh for this slice remain pending.

**Next:** Review the default Budget rectangle with edge 1 Bevel, corners C1/C2, and an Undermount cutout: expect INR 4000, 20 sq ft billable area, and restored sink settings after save/refresh. All requested core pricing categories are now implemented; prioritize end-to-end verification, usability polish, final rate review, ANSWERS.md, screenshots, and fresh-unzip packaging before additional features.

## Save feedback and editor usability

**Candidate contribution:** Approved proceeding with the proposed usability improvements: visible drawing/estimate while configuring, unsaved-change feedback and navigation protection, and narrow-screen usability. This approval does not establish that the candidate completed the earlier browser walkthrough.

**AI assistance:** Made the desktop drawing/estimate panel sticky with a viewport-bounded scroll area and a pinned total/status header. Added a compact sticky mobile total-and-save bar, constrained input widths, larger checkbox hit areas, and a horizontally scrollable estimate region. Moved the primary save action into the preview panel. Replaced duplicated page-level save messages with shared editor status for new, saved, dirty, saving, and successfully saved states.

**Navigation decisions:** Migrated the route shell from BrowserRouter/Routes to createBrowserRouter/RouterProvider with the same routes and layout, enabling React Router useBlocker. Compare the current editor snapshot with the initial or last successfully saved snapshot. Changing a value and reverting it removes dirty status; hidden irrelevant return/sink values do not affect it. In-app navigation away from a changed editor opens a native modal with Stay here or Discard and leave. Reload/close uses the browser beforeunload warning when there are changes or an active save. During saving, the modal prevents discarding until the request finishes. Successful create navigation is explicitly allowed after the save resolves, while failed saves retain the draft. No API or database changes were required.

**Verification:** Final frontend TypeScript/Vite build passed. Existing geometry and pricing checks passed. Attempted browser verification through the browser tool, but the browser access host was unavailable. Thus modal behavior, sticky positioning, save navigation, and narrow-screen appearance have not been visually or interactively verified; do not describe them as browser-tested.

**Next manual checks:** Change a field, click the home link, choose Stay here and confirm draft remains; repeat and discard. Change a field then revert and verify the warning disappears. Save a new job and confirm it opens the saved editor without warning. Edit/save a job and confirm Changes saved, then refresh. Try browser Back and dirty-page reload. Check desktop scrolling and a phone-width window, including the sticky mobile save bar and keyboard focus in the dialog.

## Interface refinement and UI standards

**Candidate contribution:** Requested a detailed UI upgrade with strict UI guidelines, while keeping the previously agreed workflow.

**AI assistance:** Reworked the existing interface using shared color/font/radius tokens, a restrained stone-and-green palette, consistent spacing, 44px form/button targets, visible focus, a skip link, semantic page regions, labeled controls and inline validation associations. Updated the shell and jobs list with clear page hierarchy, material-only list metadata, retry/loading/empty states, and descriptive job links. Added a page description meta tag. No backend or pricing-rate changes were made.

**Editor decisions:** Configuration is grouped into job/material, shape/dimensions, and expandable finish/cutout sections. Shape buttons use literal shape previews and pressed states. At wide sizes the configuration, plan, and quote form three visual regions; smaller layouts reflow and retain the mobile total/save bar. Plan view includes a legend, billable-area/exposed-length facts, and expandable measurement notes. Quote has a large INR total, save state, explicit rate units, separate charge rows, and a full-width save action. Finishing summaries remain visible when sections are closed. Invalid sink/layout errors also appear beside the quote so they remain discoverable. Clicking the current shape no longer clears its edge/corner selections.

**Verification:** Final frontend TypeScript/Vite build passed, and all geometry/pricing checks passed. Checked contrast mathematically for primary text/button, muted text, selected controls, dirty state, and error text: ratios ranged from 5.42:1 through 13.24:1, exceeding 4.5:1 for those tested pairs. This is not a complete accessibility audit. Attempted browser preview: the browser connector reported an unavailable host, and native inspection reported that the Counter Quote Chrome window was minimized. No rendered screenshots or responsive interaction results were obtained; visual verification remains pending.

**Files:** frontend/src/index.css, main.tsx, components/CounterEditor.tsx, pages/JobsPage.tsx, pages/NewJobPage.tsx, pages/JobPage.tsx, and frontend/index.html.

**Next:** Restore the browser window, refresh, and review desktop and phone-width layouts, expandable sections, SVG labels, keyboard focus, errors, and navigation warnings before capturing submission screenshots.

## Candidate supplied new job reference design

**Candidate contribution:** Supplied a concrete screenshot specifying the desired new-job visual style: a horizontal customer details strip, shape-first accordion, large central dimensioned plan, right-side price breakdown, green total, and separate save actions.

**AI assistance:** Adapted the shared create/edit editor to that reference. Added reusable line icons and extracted the dimensioned drawing into CounterPlan.tsx. Reworked customer details into a full-width strip with name, project/location, installation area, and optional notes. Added shape-first and material/finish accordions, dimensional arrow/tick guides, outlined selectable corners, a plan toolbar, five-part plan summary, a collapsible icon-led price breakdown, and a green total. Preserved existing geometry, pricing, save protections, accessibility alternatives, and responsive reflow.

**Functional details:** Feet/inches inputs remain the source measurements; the plan unit toggle changes labels between feet/inches and metric metres without changing pricing or saved data. Add/Edit sink opens its settings and selects Undermount when adding the first cutout. Add note focuses the job notes input. Reset confirms before resetting countertop configuration and retains customer context. All jobs is a navigation action beside Save. Did not add fake bumpout or draft-save controls, or unspecified additional service charges; those screenshot controls are outside the implemented scope. Pricing notes explain the current exclusions instead.

**Persistence:** Added ProjectLocation (200 characters), InstallationArea (Kitchen/Bathroom/Other), and JobNotes (1000 characters), included them in editor dirty tracking and API payloads, and generated AddCustomerDetails through EF tooling. Existing jobs receive blank location/notes and Kitchen installation area. These new metadata fields do not affect price.

**Verification:** Final TypeScript/Vite frontend build passed; geometry/pricing checks passed; all 38 backend tests passed, including customer context create/edit/reopen, length validation, allowed installation areas, and legacy migration defaults. Restarted the API to apply the additive migration. Checked source text encoding after the large markup change. No rendered browser inspection was completed for this reference iteration; desktop and narrow-screen visual matching and toolbar interaction checks remain pending.

**Next candidate review:** Refresh /jobs/new, compare the layout to the supplied reference, test the display-unit toggle and toolbar, save a job with location/notes, and reopen it. Review all three shapes and the INR 4000 example before submission screenshots.

## Full regression testing and compact jobs listing

**Candidate contribution:** Supplied a screenshot revealing stretched spacing, requested complete testing, then specified a compact Home screen with nine columns, real geometry previews, combined search/filter/sort controls, catalogue validation, legacy compatibility, keyboard navigation, and explicit state handling. The new request explicitly includes quality in the list and supersedes the earlier decision to omit that column.

**AI investigation:** Traced the screenshot's excessive row/button heights to a broad `.rectangle-preview svg` rule applying the drawing's 250px minimum height to every icon. Scoped it to `.counter-plan` and added intrinsic icon dimensions. Source inspection also found no existing database-backed catalogue: material choices were hardcoded in the editor and the API accepted arbitrary strings. The working API confirmed four saved jobs with one unlisted material. Existing code had no update timestamp or saved price snapshot.

**Implementation:** Added an EF-seeded Materials table and GET /api/materials, and validated submitted material names against the catalogue on create/update. Retained legacy material strings without a foreign-key rewrite. Added nullable UpdatedDate and EstimatedPrice; the API owns timestamps and the editor saves its calculated estimate. The list uses snapshots when present. For older complete designs it calls the same quoteCounter function as the editor and labels the result Current estimate; incomplete or invalid designs show Not available. Material corrections require an explicit user selection. Catalogue and quote metadata were added through an EF-generated migration and applied to the working API without removing jobs.

**Listing UX:** Added Job ID, customer, geometry-driven shape thumbnail, material, quality, area, estimated price, last update, and Open action. Search supports names and IDs, combines with material/shape filters, and sorts by recent/oldest/highest/lowest. Missing prices sort last. Older update dates remain Not recorded; sorting falls back to creation time. Filters live in the URL. Added matching counts, clear controls, loading placeholders, empty/no-match/error/retry states, focusable rows with Enter/Space navigation, and a horizontally scrollable table preserving all columns on small screens. Kept a single prominent Create Job action on Home.

**Testing setup:** Added docker-compose.test.yml, an isolated API database and frontend, pinned Playwright test tooling, executable browser/API tests, accessibility scans, JSON reports, and responsive screenshots under gitignored test-results. Test data is synthetic and separate from the working database. Updated DEVELOPMENT.md with repeatable commands and limitations.

**Failures found and corrected:** Browser tests identified insufficiently exact control labels, invalid nested definition-list markup, and rapid URL filter changes overwriting previous selections. Added explicit accessible names, corrected the plan summary markup, and merged filter edits with the latest URL. Verified the spacing fix with rendered screenshots and bounding-box checks from 320px to 1672px. Inspected desktop and mobile listing screenshots. WebKit initially timed out during its cold-start automatic click check; an isolated screenshot-and-pointer rerun passed, and the regression script now captures the first rendered frame before that action.

**Verified so far:** Production frontend build passed, geometry/pricing checks passed, listing helper checks passed, all 40 backend tests passed, and all 11 listing browser checks passed. Accessibility scans of the editor at desktop/mobile and the listing reported zero violations for the selected WCAG A/AA tags. API restart persistence passed in the isolated environment. The broader browser suite is undergoing its final confirmation run; final counts are recorded below when complete. Automated accessibility checks are not a complete manual accessibility audit.

**Limitations:** Filters operate locally on the small dataset. New quote snapshots are calculated by the shared client-side pricing utility and stored after range validation; the backend is not an independent pricing authority. Old complete jobs use clearly marked current estimates until saved again. No pagination, catalogue management UI, authentication, invoicing, or unrelated ERP features were added.

**Final confirmation:** Full isolated browser/API regression passed 22/22, including Chromium workflows, Firefox smoke, WebKit smoke, error recovery, navigation protection, responsive SVG sizing, and editor accessibility. Listing browser verification passed 11/11, including all columns, dynamic previews, saved amounts, combined filters, sort modes, legacy handling, no-match state, responsive overflow, keyboard/row/Open navigation, catalogue selection, and listing accessibility. Backend tests passed 40/40. Final frontend production build and both calculation/listing logic checks passed. Restart persistence passed separately. The SVG height defect and the issues discovered during browser testing are fixed; earlier pending browser-verification entries are superseded for the tested scenarios. Reports and screenshots are in test-results; no blanket claim is made for untested browsers or a full manual accessibility audit.

## Downloadable PDF estimates

**Candidate contribution:** Requested a downloadable PDF version of the estimate.

**AI assistance:** Added Download PDF to the shared create/edit quote panel. Added a lazy-loaded client-side jsPDF exporter, bundled regular/bold Noto Sans fonts and their SIL OFL license, and saved the dependency manifest/lockfile. No backend service or database change was needed. Extracted one current-design payload builder for saving/exporting so both use the same editor fields.

**Document decisions:** Export the current editor values using the existing quoteCounter pricing utility. Require a customer, valid catalogue material, and valid dimensions/cutout. New or unsaved designs are clearly marked Draft; saved designs are labeled as using current demo rates rather than implying a historical-price guarantee. Include customer/location/installation area, material/quality, vector countertop plan, dimensions and return lengths, selected edges/corners, sink opening, billable area, itemized rates/quantities/amounts, INR total, notes, provisional conditions, and numbered pages. Export never saves the job or changes dirty state. Generate a sanitized customer/job filename. Fonts load from the application's bundled assets, with recoverable loading errors.

**Verification:** Rebuilt the isolated frontend image with npm ci to verify the new dependency installs from the committed manifests. Final TypeScript/Vite build passed. Nine isolated browser/PDF checks passed: invalid-input gating; default one-page INR 2200 draft; INR 4000 upgrades with unchanged area; L and unequal-U pricing/geometry; long notes without truncation; saved PDF without Draft or extra API writes; invalid geometry; mobile download and font failure/retry; and no uncaught generation errors. Used Poppler in the disposable test container to extract text, inspect fonts/page counts, and render every generated PDF to PNG. Inspected the rendered rectangle, L, U, saved, and long-note pages. Confirmed the rupee glyph, totals, legibility, and no overlap/clipping in those cases.

**Issue found during visual review:** An otherwise short saved U quote initially left disclaimer text on an extra page. Shortened the conditions, kept the paragraph together, refined its spacing, and added a one-page saved-quote assertion. The final rerun passed all nine checks. Long notes still paginate to two pages as intended. Previous backend and full-browser results above were from the earlier regression; this slice added PDF-specific checks rather than claiming every earlier suite was rerun.

**Sources:** [jsPDF official repository and font guidance](https://github.com/parallax/jsPDF), [Noto Fonts](https://github.com/notofonts/noto-fonts). Fonts and license are bundled in frontend/src/assets/fonts. PDF reports, extracted text, and rendered pages are in test-results. DEVELOPMENT.md includes the repeatable PDF test command.

**Candidate contribution:** Requested an ongoing journal to make contributions, AI assistance, calculations, and decisions easier to explain in an interview.

For each subsequent meaningful step, record:

- **Objective:** What problem was being addressed?
- **Candidate contribution:** What did the candidate choose, investigate, implement, or personally verify?
- **AI assistance:** What did AI research, suggest, generate, or review?
- **Decision and reason:** What approach was adopted and why?
- **Evidence:** Relevant files, source links, screenshots, or actual check results.
- **Status and limitations:** Completed, proposed, verified, blocked, or deferred.

Only mark a check as passed after it has been performed. Record reversals and bugs as part of the reasoning. Before submission, use this journal to write concise, accurate answers in ANSWERS.md and retain only claims the candidate can explain.
