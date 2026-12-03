# Transfer, security, data and acceptance plan

## Source layout and runtime constraints
The included repository uses Node >=22.13.0, pnpm (version pinned in package.json), Vinext/React/Vite and a Cloudflare Worker entrypoint. The actual manual app is in public/, not the starter React page. app/page.tsx routes to that app. Retain the lockfile and inspect package scripts before building. Sites-specific framework helpers/auth bindings may need replacement for a different host; this is not a deploy-anywhere binary.

The static manual UI can be inspected by serving public/ over HTTP locally. That does not supply the AI server routes, production identity, or cloud storage. Do not present a static preview as a working full AI app.

## Critical security adaptation
The existing server trusts Sites-supplied identity headers (including oai-authenticated-user-id) and checks request origin. On a new host, a client-supplied header is NOT proof of identity. Replace this boundary with properly verified server sessions/tokens or a trusted authenticated proxy that strips spoofed headers. Preserve owner authorization on every project, sheet, file, and AI endpoint. Never solve migration by disabling authentication.

Store OPENAI_API_KEY only in the destination server secret manager. Optional OPENAI_MODEL is server configuration. No key is included here. Do not put secrets in frontend variables, bundles, browser storage, backups, prompts, screenshots, or Git. The owner's saved Notepad key is outside this package. Replit Secrets configuration and Sites hosted configuration are separate.

## Existing browser-local project format (historical version 1)
Envelope: format="forma-takeoff", version=1, project={...}.
Project fields include id, name, sheets, items, labels and additional settings.
Sheets include id/name/image (JPEG or PNG data URL), width/height, scale (feet per image pixel), and optional pixelsPerInch/scaleSource.
Items include id/name/category/qty/unit (EA/LF/SF), deduction/rate/type (length/area/count/manual), sheetId, points (original image coordinates), and optional labelPosition.
Preserve categoryColors, annotationStyle, learningExamples, aiRuns, and unknown fields. Verify exact current schema in source before implementing an importer. Do not silently discard newer fields or overwrite an existing job on a duplicate import.

## What must still be exported
- From the old app in the same browser/profile that contains the jobs: project Backup exports. A source checkout cannot recover IndexedDB stored on the owner's computer.
- From Replit: current source archive or connected Git repository, database export/schema, and stored plan/file objects. Do not include secret values.
- Original PDF/image plans if needed for migration and tests. This ZIP contains no real customer plan dataset.
- Full chat transcript if required: this package provides a structured history, not an account conversation export.

## Migration sequence
1. Back up source, data, files and schema; inventory project/sheet/item counts and totals.
2. Run locally or in an isolated destination with synthetic test data.
3. Adapt identity, API routes and storage to the chosen host; preserve owner scope.
4. Implement/import old projects with duplicate detection, error reporting and rollback.
5. Compare counts, quantities, totals, category colors, scale, labels, and sampled geometry before/after.
6. Test using the owner's sign-in on desktop; then mobile if supported.
7. Point the owner at the destination only after acceptance; retain old app/backups through migration.

## Acceptance checks
- Project creation works and errors are actionable.
- PDF with multiple pages and a PNG/JPEG produce selectable correct previews; drag/drop and picker both work.
- Saved project reopens after refresh with images, scale, geometry, rates, and totals intact.
- Mouse zoom/pan, live line, double-click length/area and count tools behave correctly.
- Category color, line width, label size/movement and panel sizes persist.
- Estimate selection highlights the intended geometry/sheet; delete/undo acts on that item only.
- AI key missing/invalid/network/quota errors leave manual tools functional and do not reveal secrets.
- Pending AI detections do not affect totals until reviewed and added.
- Rerun/correction history never duplicates accepted items silently.
- Unauthorized users cannot read or change private data or trigger paid AI.
- Real-plan detection accuracy is measured separately from synthetic functional tests.
