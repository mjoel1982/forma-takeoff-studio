# Product requirements and history

## Goal and operating approach
Forma Takeoff Studio is a single web application for Joe Morales to perform construction-plan takeoffs for cabinetry, doors, windows, walls, molding/trim, closets, and eventually shelves. Manual measurement must remain usable independently of AI. The desired visual direction is a bold, refreshed Houzz-inspired workspace, with plan thumbnails on the left, a large plan canvas in the center, drawing controls, and a review/estimate panel beside it.

The owner prefers practical autonomous work, preservation of prior work, and exact status reports over repeated permission questions or unsupported “published” claims. Avoid building a third replacement app without a justified migration plan.

## Projects and plans
- Create, list, rename, open, and delete projects.
- Upload PDFs and images; handle multiple sheets, select the sheet to work on, and show page thumbnails.
- Provide file picker and drag-and-drop, clear loading/errors, and save/reopen after refresh.
- Project data and geometry must survive reload. Preserve all original job records during migration.
- Backup and restore projects; eventually cloud persistence with private sign-in across devices.
- Desktop web first; future installable phone/desktop experience after reliability.

## Scale and geometry
- Mouse-wheel zoom centered around the pointer; pan comfortably without relying on +/- buttons.
- Show a live line while moving the pointer during length/area measurement.
- Double-click an endpoint to finish length; double-click final corner to close area. Save once, without duplicate endpoints; keep the tool active for the next measurement.
- Prevent browser text-selection blue overlays during drawing.
- Calibrate per sheet. Desired default/recognition is 1/4 inch = 1 foot, but verify the actual drawing scale. Never equate a scanned-image pixel to a physical inch without a basis.
- Count objects, measure lengths (LF) and areas (SF), and preserve original image-coordinate geometry.

## Categories and readability
- Separate colors for upper, lower/base, and tall cabinets, interior and exterior doors, windows, trim, and other categories.
- Color changes affect existing and future geometry in that category and persist in backups.
- Global line-width and label-size controls; draggable labels and reset positions.
- Labels must not obscure the plan or overlap unnecessarily.

## Estimates and selection
- Keep review and estimate visible while viewing/drawing on the plan.
- Select/hover an estimate row to highlight the corresponding line/area/count on the correct sheet, using a distinct selection color and bringing it into view.
- Quickly delete individual rows using an X; provide undo for accidental deletion.
- Editable rates and deductions, quantities, totals, CSV export, and printable reports.
- Resize/hide both sheets and estimate sidebars; reopen easily and remember layout settings.

## AI-assisted workflow
1. Choose project and sheet from uploaded plans.
2. Calibrate or verify scale.
3. Choose target categories and explicitly start AI for that sheet.
4. Receive proposed detections with visible geometry and uncertainty.
5. Review, correct classification/position, reject false detections, and add missed objects manually.
6. Approve detections and explicitly add them to the estimate; pending AI output must not silently change priced quantities.
7. Save approved corrections/examples for optional use in later requests.

Teach doors, windows, walls, baseboard, crown, cabinets, other/not-an-item, and interior/exterior door distinctions using visual examples, boxes/traces, notes, and corrections. Support differing plan styles and English/Spanish labels. Capture original suggestions and correction history. “Learning” means persisted examples/context initially, not automatic model retraining or guaranteed continual improvement.

## Repeated reported failures
New Project/Start New Project and Add Plan/file picker sometimes did nothing. Double-click produced blue selection rather than saving. AI boxes were scattered outside the building, duplicate candidates appeared, and 95% confidence labels looked unjustified. A sheet could not be reanalyzed after corrections. Manual and AI experiences were separate. The Replit task later waited on a three-question real-plan benchmark while the practical upload flow was still blocked.

## Project evolution
Initial browser-local manual app at morales-takeoff.nutmeghippo1.chatgpt.site. A rebuilt Sites implementation was saved through version 13 with manual tools, learning examples, and server-side AI routes. A separate Replit implementation was created to provide usable secret configuration and authenticated AI functionality. The owner requested merging manual and AI capabilities in one application. That merge and subsequent bug repairs require verification in Replit; source-v13 alone does not establish their completion.
