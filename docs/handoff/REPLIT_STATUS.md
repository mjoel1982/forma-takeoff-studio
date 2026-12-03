# Replit inspection report — November 7, 2026

Source: read-only Replit Agent response for app 2889d0fd-b10c-403b-8b3b-0b6414cd311d. These are provider-reported findings, not an independent rerun of the app.

Current source revision: d48e629, “Restore Forma preview and complete manual plan upload setup.” Working tree reported clean. Visible version label: 2026.10.26-upload-3. All workflows reported stopped; nothing was restarted for this export.

Source contains New project in Studio, create-and-open navigation, PDF/image previews, page selection, private sheet saving and reopening. The latest merge changed upload/PDF components AFTER the last successful end-to-end test, restored a scripted showPicker()/.click() picker, added a sheet-name requirement and larger selected-page preview, without changing the visible version label. Prior test results do not certify this exact merged revision. The chooser failure in the owner's actual signed-in browser and real-plan AI accuracy remain unconfirmed.

## Reported architecture
TypeScript pnpm monorepo; React/Vite/Tailwind/TanStack Query/Wouter frontend; PDF.js; Node/Express 5 backend; Clerk with server-side owner authorization; PostgreSQL via pg/Drizzle; private Replit App Storage for plan files; server-side OpenAI requests.

## Previous passing test scope
Using synthetic plans, real API routes/development database/private file storage, and simulated owner authorization:
- Create named project and automatically open it.
- Save disabled before valid file selection.
- Native PNG chooser and preview, private saving, reload/reopen with matching raster dimensions.
- Native chooser inside a sandboxed frame.
- Two-page PDF preview; selection required; page 2 save and rotated portrait dimensions.
- Saved PDF sheet opened in new tab and after reload.
- Invalid dropped text file produces error and disables Save.
- Valid dropped PNG clears error and enables Save (not saved as a third sheet).
- Missing AI connection disables analysis; no analysis runs created.

These tests preceded the latest merge and did NOT use the owner's actual Clerk/Replit embedded session. No tests or AI requests were run by that read-only inspection.

## Export gap
No external GitHub/GitLab repository is connected; only internal Replit remotes were reported. The connector does not return a downloadable source archive. Export is available in Replit's Files pane, three-dot menu, Download as zip. Projects offers separate Export backup/CSV and, where available, original file downloads. A source ZIP alone does not migrate database records, private stored plans, authentication configuration or secrets. No Replit database dump or private file backup is included here.

## Browser follow-up
The signed-in Replit workspace was opened during this export. The currently selected task #2 visibly remained blocked on real-plan door validation; source file controls were accessible, but no source ZIP was retrieved through the available controls. This package therefore contains no newer Replit source archive.
