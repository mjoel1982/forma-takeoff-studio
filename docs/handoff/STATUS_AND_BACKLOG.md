# Status and remaining work

Status meanings: recovered = source physically included; reported = historical conversation claim; pending verification = do not call complete without a fresh check. This is not a current production certification.

## Recovered Sites version 13
- Manual app source: public/index.html, public/app.js, public/style.css; PDF.js and worker included.
- Browser-local IndexedDB projects, backup/restore, multiple sheets, measurements and estimates.
- History reports mouse zoom, live drawing, double-click completion, category colors, cross-highlighting, inline delete/undo, resizable panels, global annotation styles and label movement.
- Learning example editor with approval/rejection, notes, corrected geometry, and exports. Examples are distinct from estimate items.
- Server AI handlers in server/analysis.mjs; dispatch through worker/index.ts.
- AI status and analysis routes; server-only key; optional model override (source default gpt-4.1).
- Selected-sheet analysis with scale confirmation and optional approved example crops; candidates require review and explicit addition to estimate.
- Four mocked server tests passed during package preparation: identity/key/origin protection, safe status, geometry/category handling, and malformed input/provider failures.
- Source README says hosted key was absent at that version and live recognition was untested. This is historical configuration, not a live key-status check.

## Newer Replit implementation (separate from recovered source)
- App ID: 2889d0fd-b10c-403b-8b3b-0b6414cd311d.
- Existing project: https://replit.com/@mjoel1982/MonstrousSparklingProgramminglanguage
- Historical app authentication used Clerk, owner-only access tied to verified owner email; editor login is separate.
- Historical screenshot showed AI candidates, but their accuracy/geometry were disputed.
- Last directly observed browser event in this thread: questionnaire dismissed, repair request submitted, task changed Waiting → Active; Agent acknowledged deferring benchmark and restoring preview/upload. Completion was NOT observed.
- No newer Replit source/data is implicitly represented by the Sites code in this ZIP.

## Priority 0 — working fundamentals
1. Confirm which app/source is authoritative; export both before merging.
2. Restore preview and diagnose concrete startup/runtime errors.
3. Prove new project → PDF/image selection → page preview → save → reopen after refresh with synthetic files.
4. Keep manual use independent of API-key presence and paid analysis.
5. Handle upload errors, unsupported/corrupt files, large files, loading and double submission visibly.
6. Protect existing projects and preserve owner-only authorization.

## Priority 1 — manual/AI unification and data migration
Combine project/sheet/geometry/estimate models; preserve original sheet IDs, measurements, rates, labels, colors and learning examples. Import old backups with a preview/report and duplicate protection. Compare totals and sample geometry before removing any old app. Add durable private cloud storage if not already implemented; browser-local storage is not cross-device storage.

## Priority 2 — geometry and review quality
Fix image-coordinate transforms through resizing/zoom/pan/rotation; reject out-of-bounds/invalid geometry. Distinguish raw AI detections from accepted measurements; avoid inflated confidence. Enable rerun without reupload while preserving accepted/manual items and correction history. Verify every sidebar/label/double-click request in the combined app.

## Priority 3 — learning and actual accuracy
Collect owner-reviewed examples across varied plan types; use only explicitly approved examples. Maintain held-out real plans with known manual counts. Measure missed, duplicate, false-positive, classification and geometry errors; do not claim a percentage accuracy from one example. Recognition of trim that is not shown needs schedules/assumptions or manual entry. Real API/billing tests remain a separate deliberate step.

## Not established as complete
Automatic reliable scale recognition; source/data migration between apps; latest Replit upload repair; persistent cloud project backup; full merged manual/AI UI; production deployment of Replit app; native Android/iOS packaging; survey-grade AI measurement; automatic fine-tuning; complete end-to-end real-plan testing.
