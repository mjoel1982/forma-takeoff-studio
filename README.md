# Forma Takeoff Studio

## Run it on this computer (version 77)

Needs only Node.js 22 or newer, with no `npm install`.

1. Double-click `start-forma.cmd` (or run `node local/server.mjs`). The app opens at http://localhost:5180.
2. Manual tools work right away with no key.
3. To turn on AI: copy `.env.local.example` to `.env.local`, paste your OpenAI key after `OPENAI_API_KEY=`, and restart. The key stays on the server and is never sent to the browser.

The local server listens on 127.0.0.1 only and rejects other hosts. It has no login of its own, so do not expose it to a network. Projects are stored in this browser (IndexedDB) for the `localhost:5180` address. Projects from the old hosted app do not appear automatically: open the old app, click **Backup** on each project, then use **Restore backup** here.

### What changed in version 59: cabinets learned from your outlines

- **✏️ Outline a cabinet (teach)** (Cabinets tab): click one corner of a cabinet run, then the opposite corner (wall to front edge), and say what it is (base, island, upper, tall, vanity). It goes in the estimate as its length (an island is its long side, not its perimeter), and Forma learns how the plan draws it: the pen colour, solid or dashed, the depth, island or against a wall.
- **✨ Find cabinets** marks every run drawn the same way on every floor plan, for review (Accept, Correct, Not this). L-shaped runs are measured along each wall to the corner; appliances (a range) break a run. Rejected runs are not suggested again.
- Older sheets: Forma asks for the same PDF once to read the line colours.
- The picture-only AI guess is still there as a last resort.

### What changed in version 58: AI or by hand, every time

Clicking **✨ Molding takeoff** or **✨ Room base** now always asks how you want to do it. Molding takeoff: ✨ AI: do it for me (casing, window trim and crown straight into the estimate), ✨ AI with the details first (the settings dialog), or by hand (Length tool, Casing). Room base: ✨ AI: find every room on this page, or by hand (click each room).

### What changed in version 57: AI in Molding takeoff and Room base

- **✨ Molding takeoff** no longer needs a door schedule. With no schedule it works out door casing from the doors drawn on the plan (swing, pair, bypass, pocket, barn, bifold), even before you mark them, one line per size and kind, 6/8 tall assumed.
- **✨ Room base** asks the first time you pick it on a page with no baseboard yet: let AI find every room on the page, or click rooms one at a time. AI rooms go beside the plan for review.

### What changed in version 56: one button for baseboard and molding
- **✨ AI baseboard & molding** (Trim & baseboard tab) does the whole trim takeoff from the drawing in one click: baseboard room by room (marked for review), door casing, window trim and cabinet crown (straight into the estimate).
- **Casing without a door schedule.** When the plans have no door schedule, casing comes from the door lines on the plan: one line per size and kind (2/8 door, 6/0 pair, 5/4 bypass, 3/0 pocket…), two faces each, or the inside face only for doors set to Exterior doors. Doors are taken as 6/8 tall. Each casing line is marked at its doors.
- **On the huffman test copy:** 13 rooms, 445.56 LF of baseboard, and 342.1 LF of casing for its 9 accepted doors (10% waste included).

### What changed in versions 53–55: door hand flipped, and sliding and folding doors
- **Version 55:** bypass doors are named with their panels, for example "Bypass door 5/4 · (2) 2/8 panels". ✨ AI find doors also offers to read the PDF again so it finds bypass, pocket, barn and bifold doors. huffman has been read for them (2 bypass closets, 2 pocket doors on sheet 1).
- **Door hand now follows the door-store rule.** Stand on the side the door swings **away** from you: hinges on your right = RH. Earlier versions used the opposite (pull-side) rule, so every LH/RH was reversed. Existing door lines were renamed to the corrected hand. Find doors on the drawing has a **Hand rule** setting (Push side, the default, or Pull side) if a customer hands doors the other way.
- **Bypass, pocket, barn and bifold doors.** Find doors on the drawing (and ⚡ Run several) now also reads doors drawn without a swing arc, from their panels in the opening:
  - **Bypass:** two sliding panels side by side, for example "Bypass door 5/4 (2 panels)".
  - **Pocket:** a panel inside the wall cavity; the opening runs from the pocket mouth to the far jamb, for example "Pocket door 3/0".
  - **Barn:** a panel (a thin rectangle) hung on the face of the wall over the opening.
  - **Bifold:** panels folded in a zig-zag across the opening, with the panel count.
  Each is marked in the middle of its opening with a symbol for its kind (sliding panels, pocket, barn rail, zig-zag). These doors have no hand. Sliding windows, counters, appliances and dimension lines are ruled out: a window has the wall running on across it, and a barn panel must have real jambs behind it.
- **Older sheets:** sheets imported before version 54 need the PDF chosen once more. Find doors asks for it; Cancel still finds swing doors only.
- **On huffman sheet 1 (test copy):** 2 bypass closet doors (5/4, the "32 32" closets) and 2 pocket doors (3/0) found, with no false hits from its windows or appliances. huffman has no barn or bifold doors; those are covered by synthetic tests.

### What changed in versions 51–52: doors always come from the drawn swings
- **The drawn swings always win.** When a sheet has door swings drawn and a scale, ✨ AI find doors (in the Doors tab, in Measure by hand, and in Run several) uses the swings instead of guessing. That gives exact positions, sizes and hands, and removes any AI door guesses on that sheet. AI only guesses on sheets with no swings drawn.
- **Each door shows its swing.** Marks found from the drawing are drawn as the door itself, for both suggestions and accepted doors: the leaf from the hinge, the swing arc and the opening, over the swing on the plan, with a small dot in the opening. Double doors show both leaves.
- **Older door lines get their swing too.** Running Find doors again adds the swing to door lines at the same openings.
- **Re-marking after a delete.** Doors you deleted from the estimate can be marked again: Find doors no longer treats their old records as "already there".
- **On huffman sheet 1:** ✨ AI find doors replaced 8 AI guesses with the 10 doors from the drawing (six 2/8, three 3/0, one 3/0 pair, each with its hand), now waiting for review.

### What changed in versions 47–50: pick several lines and delete them at once
- Every line in the list beside the plan, and every row in Takeoff & estimate, has a checkbox. A bar on top has **Select all** and **Delete selected (N)**.
- On the plan, Shift+click (or Ctrl+click) with Select adds or removes lines. Picked lines are outlined in blue. Clicking empty plan clears the picks.
- The tool bar's **🗑 Delete** shows the count ("Delete (2)"), and the Delete key works too.
- Deleting several asks once, then removes them together. One Undo (Ctrl+Z) brings the whole group back.
- Fixed (version 49): a load-order mistake in version 48 kept the checkboxes from appearing.

### What changed in version 46: select a line and delete it
- **Select** (first button in the tool bar): click any measured line, area or count on the plan to select it; it's highlighted and its row is selected beside the plan. Every line has a wide invisible grab area, so thin lines are easy to click. Clicking empty plan clears the selection.
- **🗑 Delete** in the tool bar (or the Delete key) removes the selected line.
- Deletes are part of the Undo list: Undo or Ctrl+Z brings the latest deleted line back, in order with your other steps.

### What changed in versions 43–45: Undo, a floating tool bar, sheet names
- **Undo:** a button in the tool bar, plus Ctrl+Z. While you are drawing, it removes the last point you clicked. Otherwise it removes the last thing you measured (a length, area, count or label), one step at a time. After a delete, it brings the deleted line back.
- **A floating tool bar over the plan** holds Move, Length, Area, Count, Undo, Finish and Cancel, with the Category, colour, scale and "Line & label size" under them. It replaces the buttons that used to sit above the plan.
- **A floating zoom bar** at the bottom of the plan holds − Zoom out, the zoom %, + Zoom in, Fit and ⤢ Bigger plan.
- **Sheet names:** each thumbnail shows the sheet's title and number read from its title block, for example "FLOOR PLAN · A1", "ELECTRICAL PLAN · A1.1" or "REAR ELEVATION · A2", above the file name.
- The trade tabs (Set up, Doors, Cabinets, Trim & baseboard, Measure by hand) keep the plan readers. Length, Area and Count are in the floating tool bar.

### What changed in version 42: AI cabinet lines kept inside the rooms
- AI cabinet and trim lines that land outside every room are now dropped before they reach the plan, for example lines above the house or on dimension lines. Rooms come from the same finder as Whole floor (room names, or door swings when there are none). The AI window and Run several report how many were dropped.
- AI suggestions are drawn lighter: thinner dashes and smaller labels. The selected one is drawn full strength.
- **On huffman:**
  - All 6 AI cabinet guesses fell outside the rooms, so the new rule would have dropped every one; they were marked Not this.
  - The estimate keeps the 10 doors and 10 baseboard rooms.
- **Still open:** reading base cabinets straight from a floor plan's counter lines was tried and isn't reliable yet. On JOBY.pdf about half the lines 2 ft off a wall are dimension lines, shelves or wall details, so it isn't included. For plans without cabinet elevations, trace cabinet runs by hand (Cabinets tab).

### What changed in versions 39–41: door hand, and a bigger plan
- **Door hand from the swing.** Find doors on the drawing names each door with its hand, for example "Door 2/8 LH" or "Door 3/0 RH", using the door-store rule: stand on the side the door opens toward you; hinges on your right = RH, on your left = LH. Double doors stay "(2) 3/0 pair".
  - The window lists doors by size and hand.
  - Running it again adds the hand to doors already marked.
  - On huffman sheet 1 that gives four 2/8 LH, two 2/8 RH, two 3/0 LH, one 3/0 RH, and the 3/0 pair.
- **Plan-first workspace.**
  - The page header and plan heading are compact.
  - The tabs, tool buttons and hints are smaller.
  - Line and label size fold into a "Line & label size ▾" button.
  - The sheets and review panels are narrower.
  - The plan box fills the window height.
- **⤢ Bigger plan** (bottom bar) hides the side menu, header and panels and shows only the plan with its tools. At an 800 px wide window that roughly doubles the plan (16% → 28% at Fit). Click ⤡ Show everything or press Esc to come back.
- **Outlines read from the plan** (room baseboard, cabinet runs) are drawn as thin lines with no corner dots, so they don't cover the drawing. A selected one is drawn full strength.

### What changed in version 38: Whole floor on plans without room names
- **Whole floor** now works when the sheet has no room names (for example JOBY.pdf, whose words are drawn as lines).
  - Forma takes every enclosed space of at least 12 SF inside the building, which is the box around the door swings it found, padded by 8 ft. That needs Find doors' door swings on the sheet.
  - Rooms are named by where they sit ("Room · upper left 2"), so the list can be matched to the plan.
  - Spaces above the top door or below the bottom door are flagged "probably outside (porch?)" and start unticked.
- **Run several → Baseboard** does the same.
- **Checked on huffman (JOBY.pdf sheet 1):** 15 spaces were found; the porch areas above and below the house started unticked, and 13 were marked.
  - Three were then marked Not this: the fireplace interior, the outside stoop by the utility door, and the corner behind the kitchen counters.
  - That left 10 rooms (about 401 LF) for review: bedroom with closet, left bath, office with closet, living and kitchen, utility, master closet, the master bath spaces, and master bedroom.

### What changed in versions 36–37: walls by colour, AI trim removed
- **Walls by colour.** Some CAD exports draw every line at one weight (JOBY.pdf does). When line weights don't pick out the walls but the drawing uses colours, the walls are taken to be the black or dark grey lines; on JOBY.pdf, dimensions are red, hatching and counters green, and fixtures magenta. Room base and Whole floor now work on plans like that. Each line's colour is kept when the PDF is read.
- **AI find trim removed** from the Trim tab and from Run several. Guessing baseboard runs from a picture of the whole sheet scattered lines across the plan; Room base and Whole floor measure along the real walls instead.
- On huffman (JOBY.pdf sheet 1, 1/4"), clicking rooms with Room base gives:
  - bedroom 155 SF and 57.46 LF;
  - office 156 SF;
  - master bedroom 213 SF;
  - utility 130 SF;
  - kitchen and living as one open 690 SF area.
  - The bedroom's printed size is 12'-8 1/2" × 11'-7". Its outline also dips into the window recess, a small overcount.
- Whole floor needs room names as text, so it can't run on JOBY.pdf (its words are drawn as lines). Use Room base there.
- Fixed: the "removed" count in Find doors.

### What changed in versions 33–35: doors marked on the door
- **Find doors on the drawing** (Doors tab) finds every swing door from the plan's own line work. A swing door is drawn as a leaf plus a quarter arc, so no schedule or readable text is needed. That makes it work on plans like huffman (JOBY.pdf), where even the text is drawn as lines.
  - Each door is marked in the middle of its opening, right on the door, and named by its measured size (for example "Door 2/8").
  - Double doors are joined into one mark ("(2) 3/0 pair").
  - Doors start as Interior doors; use Correct to change one.
  - Pocket, sliding and bifold doors have no swing arc and aren't found; count those by hand.
  - The window can also remove the AI-placed door marks on that sheet (on by default) and put the doors straight into the estimate.
- **Marks snap onto the door opening.** Door tags read from a schedule now go on the door's opening instead of the tag text, and AI door guesses snap to the nearest real door (within 6 ft). Door casing marks sit just inside each door, on its swing side.
- **Run several → Doors** uses the door swings on every scaled sheet when there's no door schedule.
- **Remove AI lines:** Everything measured has a "Remove N AI lines" button on each category with AI-placed lines (for example scattered AI cabinet or baseboard lines). It asks first, and lines you measured or read from the plans stay.
- **Door swings are kept for each page** when the PDF is read (under 1 KB per page). For sheets added before version 33, Forma asks for the same PDF once.
- **Checked:** on a test copy of JOBY.pdf sheet 1 at 1/4", 10 doors were found: six 2/8, three 3/0 and one 6/0 double. On the demo plan the four swing doors were found and every door mark moved onto its opening.

### What changed in versions 30–32: molding marked on the plans, and a list of everything measured
- **Door casing is now one line per door type and plan sheet, marked at each of those doors.** For example, "Door casing · B 2/8 6/8 L (2 doors × 2 faces)" is 75.53 LF, with a mark at both B doors labelled "Casing B 75.53 LF". Each line notes the door size and LF per face.
  - Doors in the schedule but not found on the plans get their own "not found on the plans" line, so nothing is lost.
- **Cabinet crown is one line per upper run,** drawn along the run on its elevation and labelled "Crown". It notes the run length and returns.
- Window casing, stool and apron stay as totals, because window tags aren't read from the plans yet.
- **Older lines are replaced.** Molding takeoff and Run several replace the older one-line totals and keep any rate you had set on them.
- **📋 Everything measured** (next to Run several) lists every estimate line by trade and category, with sheet, quantity and how it was measured. "How" is one of: door tag, printed dimensions, room walls, counted on the cabinet elevation, door schedule marked at each door, from the schedules, AI accepted, traced by hand, or typed in.
  - **Show** opens the sheet and highlights that line on the plan.
  - Items still waiting for review are listed too, with their own Show.
  - **Export list (CSV)** saves the whole list.
- Casing marks never count as door tags when the door reader runs again.
- **Checked on the demo plan** (separate test address): the five door casing marks sit at doors A to D, and the crown sits along the upper run. The casing total is unchanged at 170.68 LF. Show opens sheet 1 with the B casing highlighted.

### What changed in versions 28–29: run several takeoffs at once
- **⚡ Run several** (orange, at the left of the plan tabs) runs any mix of takeoffs in one go, without each one's own dialog. Steps:
  - **Check and set the scale on every sheet:** confirmed scales are applied.
  - **Doors from the door schedule:** marks every door tag on the plan sheets.
  - **Cabinets from the elevations:** marks base and upper runs, with door and drawer counts. Their door and drawer front lines are added when the runs are accepted.
  - **Baseboard for every floor plan:** every sheet at 1/4" or smaller with room tags and wall lines; porches and garages are left out.
  - **Molding:** door casing, window casing, stool, apron and cabinet crown go straight into the estimate. Re-running updates the same lines.
  - **✨ AI on the open sheet:** AI find doors, cabinets and/or trim. It needs "I checked this sheet's scale" ticked and runs one category after another. AI marks always wait for review.
- Each step shows its result in the window as it runs. At the end, **Review on the plans** opens the review panel.
- **Put plan-reader results straight into the estimate** (off by default) accepts the doors, cabinet runs and rooms read from the plans, skipping review.
- **Running again never duplicates.** Unreviewed marks are replaced; accepted ones are reported as already there or already done. The ticks you choose are remembered.
- **Fix:** reading the door schedule no longer replaces unreviewed room-baseboard suggestions on the same sheet.
- **Checked on the demo plan** (separate test address, so no real project was touched):
  - One run: both scales confirmed; 5 of 5 doors marked; base 9 LF and upper 11 LF with 13 doors and 6 drawers; 5 rooms at 251.09 LF; 5 molding lines.
  - A second run with "straight into the estimate" added the 12 plan-reader results, for 20 estimate lines in all.
  - A third run added nothing.

### What changed in version 27: tools grouped by trade
- The plan toolbar is now a row of tabs, each showing only its own buttons with a one-line hint:
  - **1 · Set up:** Check scale, Set scale by hand, ¼″ preset, Move labels.
  - **Doors:** Read door schedule, ✨ AI find doors, Count doors by hand.
  - **Cabinets:** Read cabinets, ✨ AI find cabinets, Trace cabinets by hand.
  - **Trim & baseboard:** Whole floor baseboard, Room base, Room divider, Molding takeoff, ✨ AI find trim, Trace trim by hand.
  - **Measure by hand:** Length, Area, Count, Teach label, ✨ AI analyze sheet (uses the chosen Category).
- AI buttons are purple and marked ✨. Picking a tab, or any AI or by-hand button, sets the matching Category (Interior doors, Base cabinets, Baseboard). Move, Finish trace and Cancel stay visible on every tab. The last tab you used is remembered.

### What changed in version 26: demo plan
- **public/demo/forma-demo-plan.pdf** is a small, made-up two-bedroom house drawn the way CAD software exports plans, so every reader has something to show. A copy is in Documents as "Forma Demo Plan.pdf". Rebuild it with `node scripts/make-demo-plan.mjs`.
  - **Sheet A1** (floor plan at 1/4"): walls, door swings, door tags, room tags, dimension strings, a door schedule (4 types, 5 doors) and a window schedule (2 types, 5 windows).
  - **Sheet A2** (kitchen elevation at 1/2"): an 11'-0" base run and upper run with doors, drawers, pulls and a dishwasher space.
- What the readers find on it (offline check):
  - **Check scale:** both sheets confirmed.
  - **Door schedule:** all 5 doors tagged, and the tags match the schedule.
  - **Cabinets:** base and upper runs at 11'-0", matching their overalls. Base has 5 doors and 6 drawers, with the dishwasher left out; upper has 8 doors.
  - **Whole floor:** 5 rooms measured: bedroom 1 48.67 LF, bath 37.06 LF, bedroom 2 55.87 LF, living 64.07 LF and kitchen 45.42 LF (its counter front left out).
- Room tags no longer pick up sheet numbers such as "A1".

### What changed in version 25: waiting items in the bid summary
- The bid summary now has a **Waiting on the plans** section. It lists suggestions marked on the plans but not accepted yet, by category, with their sheets, count and quantity, for example "Baseboard · p. 11 · 16 · 875.6 LF".
- These are not in the totals: only accepted items are. To add them, open the sheet, click **Review beside plan**, then **Accept all**.

### What changed in version 24: bid summary
- **Bid summary** (Takeoff & estimate page) builds one printable page for the job, grouped by trade:
  - **Door store:** interior and exterior doors.
  - **Cabinet shop:** base, upper and tall cabinets, door and drawer fronts, toe kick, closet shelving, and cabinet crown.
  - **Trim & molding:** casing, window stool and apron, baseboard, and room crown.
  - **Other:** anything else.
- Identical lines are combined, with a × count and the sheets they come from. For example, the three "E · 2/8 8/0 R" door tags become one line, × 3. Each category shows its quantity and total, each trade a subtotal, and the page a grand total. Tax and markup are excluded.
- **Before sending** lists what to clear first:
  - lines with no rate;
  - suggestions still on the plans but not accepted, by kind;
  - traced lengths or areas on sheets whose scale hasn't been checked;
  - door schedule and plan mismatches, and cabinet runs that don't add up to their printed overall;
  - the molding waste and trim settings in use.
- **Print or save as PDF** prints the page. **Download (HTML)** saves a standalone copy. An optional company name prints in the header and is remembered on this computer.
- **Test project (104 Hills Way):** the page listed 72 unpriced lines and 43 suggestions waiting (9 casita door tags, 18 cabinet runs, 16 rooms). It also flagged door K's schedule mismatch and the BBQ elevation run.

### What changed in version 23: Check scale
- **Check scale** (plan toolbar) reads the scale printed on every sheet (for example 1/4" = 1'-0") and checks it against that sheet's own dimension strings.
  - Neighbouring dimensions on one dimension line sit apart by half of each value, so their spacing shows the real drawing scale. Both horizontal and vertical strings are used.
  - A scale is confirmed when at least 3 dimension pairs agree within 3%. It also has to be what most of the sheet's dimensions point to.
  - This catches a PDF printed smaller or larger than full size: the labels say 1/4" but the dimensions don't agree.
  - Sheets with no dimension strings say so, and so do sheets whose dimension-like text doesn't line up, which is usually a schedule table.
- **Use the checked scale** sets the scale on one sheet or on all confirmed sheets.
  - The sheet records where its scale came from ("printed 1/4" = 1'-0", checked against 56 dimensions").
  - Traced lengths and areas on that sheet update.
  - Amounts taken from printed dimensions (cabinet runs, room baseboard) stay the same.
  - A sheet whose scale already matches can be marked as checked.
- **Real-plan check (104 Hills Way):**
  - Sheet 11's 1/4" preset is correct: 64 dimension pairs agree, median 0.03% off.
  - 11 more sheets were confirmed and set: the plans at 1/4", the site plan at 1/8", and the cabinet elevations at 1/2" (26 to 56 pairs each).
  - Sheet 9 (schedules) is correctly not confirmed.
  - So the room baseboard numbers are not off because of scale. Bedroom 2's small shortfall against its printed size comes from how walls are traced.

### What changed in version 22: whole-floor baseboard
- **Whole floor** (plan toolbar) measures every tagged room on the sheet in one pass. On this plan that takes about 1.5 seconds per sheet.
- **What gets measured:** each space that holds a room tag (for example BDRM. 2) is measured the same way as clicking it with Room base.
  - Spaces with no tag are skipped, such as the area outside the building and legends. So are sheet references like R3.01.
  - Rooms open to the outside or the sheet edge are listed as not measured. Tags Forma can't place in a room are listed too, so you can use Room base there.
- **The dialog:** one row per room, with baseboard LF, what was left out (doorways, cabinet fronts) and area.
  - Porches, terraces, patios, decks, BBQ areas and garages start unticked.
  - Rows holding several open rooms are highlighted.
  - The total updates as you tick rooms.
- **Mark rooms on the plan** adds one reviewable suggestion per ticked room.
  - Unreviewed suggestions for the same room are replaced.
  - Rooms already accepted or reviewed are locked, so running it again never duplicates.
- **Real-plan check:** sheet 11 found 17 rooms and ticked 16, totalling 875.6 LF. The garage started unticked. Marking replaced 7 earlier suggestions with no duplicates. Each outline sits on its room's walls.
  - The open living, dining, den, media room and foyer come back as one 368 LF area.
  - The KITCHEN tag sits in a small nook (6.43 LF), so most of the kitchen's walls are counted in that open area.
- **Sheet 12 (casita), offline check:** 7 rooms; the covered porch, terrace and BBQ would start unticked.

### What changed in version 21: baths and fixtures in Room base
- **Double counting fixed.** Some walls are drawn as two lines with an open end. The fill used to slip into the hollow between those lines and count both faces. Parts of a room narrower than about 6″ are now trimmed off.
- **Vanity and counter fronts.** Sinks and cooktops drawn inside a counter used to make it read as wall. Each straight edge of the room is now judged as a whole: if at least 25% of it reads as a counter front, all of it is left out.
- **Wall versus cabinet test.** Only lines less than 1″ apart count as one front. At ¼″ scale a wall's two faces are only a few pixels apart, and they were being joined.
- **Door swings.** Room cores are measured from walls only, so a door drawn swung open into a room no longer splits the room. Swings still close doorways.
- **Measure again.** Clicking a room that has an unreviewed suggestion measures it again and replaces the suggestion.
- **Real plan (sheet 11), before → after:**
  - Master bath 104.35 → 69.94 LF, with the vanity front (about 11 LF) left out.
  - Powder 20.26 → 12.44 LF, with the floating vanity front left out.
  - Bedroom 2 55.25 → 52.26 LF and Bedroom 3 54.81 → 53.03 LF. Some of the old total was double counting inside wall hollows.
  - The plan's dimensions give about 54.8 LF for Bedroom 2, so the new reading is about 2.5 LF short. It is close, but not exact.
- **Still a limit:** the front of a built-in tub (an apron against the room) and cabinet end panels read as wall.

### What changed in version 20: click-a-room baseboard
- **Room base** (plan toolbar): click inside a room. Forma finds the room from the plan's wall lines and measures baseboard along its walls. It leaves out:
  - doorways and other openings,
  - the fronts of base cabinets (a line with a counter-deep band behind it).

  The result is a dashed suggestion named after the room tag (for example "Baseboard · BDRM. 2"). It shows the room's area and the LF left out. Accept it to add it under **Baseboard**. Its quantity comes from the walls, so changing the sheet scale later won't change it.
- How the room is found:
  - Walls are the strokes heavier than the sheet's usual thin line weight. Grey lines are ignored.
  - Door swings (drawn as curves) and their leaves close each doorway while the room is filled, but never count as wall.
  - Each open area at least 20″ from any line is a room core, and the space between cores is shared out to the nearest one. So shallow spots, like beside cabinets or in closets, stay with their room.
- **Room divider**: click two points to close an opening that has no door swing, such as a cased opening, pocket door or open plan. Then click each side with Room base. Shift-click a divider to remove it.
- Clicking a room that is already measured or already in the estimate just tells you so.
- New uploads keep each page's wall lines with the sheet (about 25 KB per page here). For sheets uploaded before version 20, Forma asks for the same PDF once.
- Needs the sheet scale. Set it, or check the ¼″ preset against a printed dimension.
- Real-plan check (104 Hills Way, sheet 11, ¼″ preset):
  - Bedroom 2 measured 55.25 LF in 191 SF. The plan's 12′ × 16′-9″ room has a 57.5′ perimeter less a 2′-8″ door, about 54.8 LF.
  - Bedroom 3 measured 54.81 LF, the office 48.9 LF and the master bedroom 91.1 LF.
  - Living, dining, den, media room and foyer are open to each other, so they come back as one 404.81 LF area named with all five rooms. The total is right; use Room divider to split it.
- Limits:
  - Baths read high in this version (the master bath read 104 LF); fixed in version 21.
  - Cabinet end panels count as wall.
  - Rooms joined by openings without door swings come back together until you add a divider.
  - Scanned plans have no line work; use the Length tool there.

### What changed in version 19: molding takeoff
- **Molding takeoff** (plan toolbar) works out trim from the PDF text, with no AI:
  - **Door casing** from the door schedule: every door type's width, height and count.
    - Interior doors and cased openings are cased on both faces and exterior doors on the inside face. Shower and garage doors get none.
    - Each face is two legs (height + casing width) plus a head (width + 2 × casing width).
  - **Window casing, stool and apron** from the window schedule, on the inside face. You can switch to casing on all 4 sides (picture frame).
  - **Cabinet crown** along every upper run found by **Read cabinets**, plus a return at each end, which you can turn off.
- You can set the casing width (3 1/2″), waste % (10), stool horn (1 1/2″) and return depth (12″). The settings are saved with the project.
- The dialog shows totals plus a breakdown by door type, window type and upper run. **Export molding list (CSV)** gives the full detail.
- **Put lines in the estimate** adds up to five LF lines (Door casing, Window casing, Window stool, Window apron, Cabinet crown), with waste included. They are in the new **Casing** category and in Crown molding.
  - Running it again updates those same lines and keeps their rates.
  - Lines the new settings no longer produce are removed, for example stool and apron after switching to picture frame.
- **Baseboard is not included.** Room outlines are not in the PDF text, so trace walls with the Length tool and the Baseboard category.
- Real-plan check (104 Hills Way), net before waste:
  - Door casing: 1,284.67 LF over 36 openings.
  - Window casing: 597.33 LF, stool 212.67 LF and apron 204.67 LF, for 32 windows (the window schedule's own total is 32).
  - Cabinet crown: 154 LF on 12 upper runs.
  - Large fixed-glass walls (for example the 20′ × 7′ unit) are trimmed like any window; edit them if they get no trim.

### What changed in version 18: door and drawer fronts in the estimate
- Two new categories: **Cabinet doors** and **Drawer fronts**. Each has its own color and is priced per piece (EA).
- In **Read cabinets**, the option "Also put door and drawer fronts in the estimate" is on by default. Accepting a cabinet run then adds up to two more lines, for example "Kitchen - Elevation 3 · base · doors" (18 EA) and "… · drawer fronts" (20 EA).
  - Lines with a count of 0 are skipped.
  - The quantity can be edited in the estimate.
  - Each line reuses your last rate for its category.
- Runs that are already in the estimate get their door and drawer lines the next time you read cabinets and mark runs, with the option on. Lines that already exist are not added again.
- Deleting a run does not delete its door and drawer lines; remove those separately if needed.
- Checked on 104 Hills Way:
  - Re-marking added 11 door and drawer lines for the 6 kitchen runs already accepted.
  - Accepting page 18 added 5 more.
  - After a $85 rate was set on one door line, page 19's new door lines came in at $85.

### What changed in version 17: door and drawer counts
- **Read cabinets** now also counts the doors and drawers in every cabinet box. They come from the drawing's line work, not its text.
  - A door is found from its dashed swing mark (the "<" or ">" drawn on the door) or its vertical pull.
  - A drawer is found from its horizontal pull. Pulls side by side at the same height count as one drawer.
- The cabinet table shows each box as, for example, *3′-0″ 2d 1dr*, plus door and drawer totals for each row and for the whole job. The cabinet list CSV has Doors and Drawers columns. Each marked run's name and note include its counts.
- To keep counts clean:
  - Appliance spaces count as zero.
  - Marks that overlap another door are dropped.
  - On base rows, pulls above counter height are ignored, so faucets and window hardware aren't counted.
  - Upper rows stop above the backsplash, so tile hatching isn't counted.
- New uploads read the line work along with the text, adding about 0.1 s per page. For sheets uploaded before version 17, Forma asks for the same PDF once.
- Real-plan check (104 Hills Way, sheets 17–22): **308 doors and 143 drawers**. I checked these elevations against the drawing:
  - Kitchen Elevations 1, 3 and 6, Pantry Elevation 1 and Casita Kitchen Elevation 1.
  - Kitchen Elevation 1's range hood space correctly reads 0. A run of narrow island cabinets reads 10 single doors.
  - Two stacked doors whose swing marks Forma couldn't pair are still picked up from their pulls.
- Limits:
  - Open shelves, glass panels and appliance panels may read as doors or as nothing.
  - A drawer drawn without a pull is missed.
  - A tall cabinet's doors above counter height are found only from swing marks.
  - Treat the counts as a strong first pass to check, not a final order.

### What changed in version 16: cabinet reader
- **Read cabinets** (plan toolbar) reads every interior elevation titled "… Elevation" drawn at 3/8″ = 1′-0″ or larger, and takes the box widths from the dimension string under or over each cabinet row. Like the door reader, it uses the PDF's own text: exact, free, no AI, and it needs a CAD-exported PDF.
- A dimension chain only counts when its spacing matches the view's drawing scale. Each run is checked against the overall dimension printed with it (✓ or ⚠). Fillers labelled "… Filler" are added to the run.
- Labels such as DW, Ref., Freezer and U.C. above a bottom-row box mark it as an appliance space. Those spaces are listed but left out of cabinet linear feet.
- The lowest row of each elevation is read as **Base cabinets** and the rows above it as **Upper cabinets**. Tall cabinets read as base; use **Correct** to change one.
- **Export cabinet list (CSV)** lists every box by elevation, row and position. **Mark runs on the plan** places one suggestion per run along its dimension line. Its quantity comes from the printed dimensions, not from the sheet scale, so it doesn't change if the scale is set later. Re-running does not duplicate runs that are already accepted or suggested.
- Real-plan check (104 Hills Way, sheets 17–22): 24 cabinet elevations and 37 rows read, giving 286.49 LF base (124 boxes) and 130 LF upper (55 boxes), with 12 appliance spaces left out.
  - 36 of 37 runs add up exactly to their printed overall dimension.
  - The one flagged run, BBQ Elevation 1, adds up to 32′-4 3/16″ against a printed 32′-5″. One of its widths is printed as 3′-3 3/16″, so that run should be checked on the drawing.
- Not covered yet: cabinet heights and depths, and plans without elevation dimension strings.

### What changed in version 15: door schedule reader
- **Read door schedule** (plan toolbar) reads the door schedule table and every door tag from the PDF's own text. This works for plans exported from CAD (Revit, ArchiCAD, Chief Architect); scanned or image-only plans have no text to read. It's exact, free, and uses no AI.
- It shows each door type (mark, size, hand, comments, category) with the schedule count against the tags found on the plans, and flags any type where they disagree.
- **Export door list (CSV)** gives the door store a full list. **Mark doors on the plan** places each tag as a suggestion; **Accept all** adds them to the estimate. Running it again does not duplicate accepted doors.
- New uploads keep each PDF page's text with the sheet. For sheets uploaded earlier, Forma asks for the same PDF once to read its text.
- Real-plan check (104 Hills Way, 25 sheets): 23 door types and 41 doors read; the plan sheets were picked automatically; 40 of 41 tags were found, and the one flagged type (K) is genuinely tagged 2 times on the plans against 3 in the schedule.
- First real AI test on the same sheet, for comparison: 18 interior-door suggestions against 19 real doors, but only 2 were in the right place. AI is kept for plans without a schedule; it needs better aiming before it's dependable.

### What changed in version 14
- **One workflow for manual and AI.** AI suggestions now appear on the plan as dashed magenta marks and in the review panel with **Accept**, **Correct**, and **Not this**. Nothing enters totals until accepted. Accepted AI items keep `source: "ai"` and reuse your last rate for that category.
- **Learning loop.** "Not this" saves a counter-example. Later runs on that category receive up to 3 approved examples and 2 "not this" examples, plus the locations you already counted, so AI looks for what is missing. This is saved context sent with each request, not model retraining.
- **Re-run without duplicates.** Re-running replaces earlier untouched suggestions, and skips anything already counted, already suggested, or previously rejected. Each run's counts are recorded in `aiRuns`.
- **Safer AI parsing.** One bad candidate is dropped and counted instead of failing the whole analysis. The prompt now ignores title blocks and schedules and asks for door type and size (e.g. "Single swing 2868") and cabinet run names.
- **Upload.** Drag-and-drop PDFs or images onto the workspace. Unsupported files and "no project open" now show a message instead of doing nothing.
- **Fix:** after setting scale, a measurement started while the save was still running was being cleared.

Owner-private Sites app. Browser-local project storage remains IndexedDB `forma-takeoff-studio`; the migration preserves the existing origin and database. Download project backups regularly.

## Source

- `public/index.html`, `public/app.js`, `public/style.css`: existing manual takeoff app and AI review UI.
- `server/analysis.mjs`: authenticated, same-origin AI endpoints; no key stored in the client.
- `worker/index.ts`: Sites/Vinext worker integration.
- `tests/analysis.test.mjs`: mocked provider tests (no real API calls).

## AI configuration

The hosted secret `OPENAI_API_KEY` must be provisioned through the approved secure OpenAI Developers/Sites flow. Never commit or paste keys into source, browser storage, project backups, or chats. Optional hosted `OPENAI_MODEL` overrides `gpt-4.1`.

Current deployment has no configured key. Live recognition and billing have not been tested. The status endpoint reports key presence only, not key validity. Candidates are approximate and require review; this is not survey-grade measurement or exhaustive detection. Trim hidden from plans cannot be inferred reliably.

Workflow: choose sheet and category, calibrate/verify scale, select AI analyze sheet, confirm scale and transmission, optionally include up to three approved cropped examples, analyze, review/correct each candidate, approve, then explicitly add to estimate. AI output does not automatically modify estimates. Approved examples provide request context; they do not automatically fine-tune a model.

## Checks

`node --test tests/*.test.mjs`

Build/publish with the installed Sites workflow. Production audience must remain owner-private unless explicitly changed by the owner. No cloud project storage is implemented.

## Version 60 — cleaner plan page
- Slim icon menu and a one-line heading while on the plan, so the drawing gets most of the screen.
- Tool areas are boxes (Takeoff tools, AI suggestions, Takeoff items): ▲ ▼ moves a box up or down (the tools box can go below the plan), – folds it. The layout is remembered on this browser.
- The floating tool bar drags by its ⋮⋮ grip (double-click the grip to put it back); ⌃ hides the category row.
- Tool hints moved into the ⓘ tooltip; takeoff item cards are compact.

## Version 61 — cut out part of a line
- ✂ **Cut out** on the plan tool bar: click a line (for example a room's baseboard), then click where the part to remove starts and where it ends. Corners snap, so corner → corner takes out one whole wall; two points along a wall take out just that stretch (where cabinets stand).
- The removed part stays faint and dashed on the plan and leaves the quantity; the rest of the room is kept. Undo (Ctrl+Z) puts it back.

## Version 62 — room baseboard drawn wall to wall
- Room reads (Whole floor baseboard, Room base) now draw each room the way baseboard is installed: straight along the walls. Door swings the tracing went around become one straight gap from jamb to jamb along the wall (or round the corner when the door sits in one); jamb returns and jogs under 11" are flattened; window and door recesses up to 15" deep are bridged.
- The footage is the length of the straight wall pieces, so what is drawn is what is counted.
- 📏 **Straighten room lines** (Trim & baseboard) redraws room lines already in the estimate on the open sheet. Lines you cut by hand are left alone; Undo puts the old lines back.

## Version 63 — delete points in Review / correct
- In the Review / correct screen, **click** a numbered point to select it (it turns orange; click more to select several). **Delete selected points** (or the Delete key) removes them and the line joins straight across; the numbers renumber themselves. Esc or **Clear selection** unselects.
- **Extend:** with one point selected, click anywhere on the plan to add a new point right after it (the new point stays selected, so keep clicking to keep extending).
- Dragging a point still moves it. Room outlines stay closed when point 1 is deleted or moved.
- Baseboard footage now follows your edits (it starts from the read footage and adds or subtracts what you changed). Doorway gaps stay gaps and show dashed.

## Version 64 — edit whole sides in Review / correct
- **Click a side** (the line between two points) to pick it. Drag it to slide the whole wall in or out, or press **Leave out side** (or Delete) for cabinets and openings; the side turns dashed and is not counted. **Count this side again** puts it back.
- **⊾ Square up** makes every nearly straight side exactly level or plumb in one click.
- **↶ Undo** (or Ctrl+Z) steps back one edit at a time. Double-click a side to add a point on it. Clicking points to delete or extend still works.
- Room outlines whose last point sits just beside the first now close properly (no hidden point 1).

## Version 65 — faster line editing in Review / correct
- Every line on the plan has a red **✕** in its middle: one click takes that line out of the count (cabinets, openings); it turns dashed with a green **↺** to bring it back.
- A **Lines** list beside the plan shows each line with its length and its own ✕ / ↺. Click a row to highlight that line.
- **⤳ Connect two points**: click one point, then another; the points between them (the shorter way round) are deleted and the two are joined with one straight line. Esc cancels.

## Version 66 — clearer panel buttons
- The top-right button now reads **Hide review** / **Show review** (like **Hide sheets** / **Show sheets**), so it is clear how to bring the side panels back.

## Version 67 — Closets tab and a slimmer tool row
- New **Closets** tab. **✨ Find closets** lists the closet-sized spaces on the sheet with a small picture of each, its size, and Walk-in or Reach-in; shelving is measured along the closet walls with the doorway left out. Walk-ins with a closet name start ticked; on sheets without room names, tick the closets from the pictures. **Closet (click inside)** measures one closet at a time. The suggestions go beside the plan as **Closet shelving** for Accept, and ✕ in Review / correct removes walls that get no shelves.
- The takeoff tool row is smaller and simpler: each tab keeps its main buttons with shorter names, and the rest sit under **More ▾** (e.g. AI baseboard & molding, Room divider, Trace by hand).

## Version 69 — correct a door (type, size, swing, style, category)
- Select a door in the estimate panel (the list beside the plan). Under the item, **Door details** lets you change:
  - **Type:** Hinged (swing), Double (pair), Pocket, Bypass (sliding), Barn or Bifold. Changing a bypass to pocket, for example, renames the item (e.g. "Pocket door 5/0") and keeps its width.
  - **Width (inches):** the name updates (e.g. "Door 2/8"). Width is read from the name when Forma has no stored width.
  - **Swing hand:** RH or LH for swing doors (flips which side the hinges are on); not used for sliding types.
  - **Style:** free text (e.g. "2-panel shaker") added to the name.
  - **Category:** Interior or Exterior doors.
- The change is saved with the item and its review record (History keeps before and after).

## Version 70 — door types from the label printed on the plan
- Find doors now reads the printed label next to each door (for example "2-8 POCKET", "2868 BYPASS", "3-0 BIFOLD", "30 in"). The label decides the type and the width, even when the drawn shape looks like a bypass or bifold. A swing arc that the label says is a pocket, bypass, barn or bifold door is replaced by that type.
- Labels are read with the same AI connection as AI find doors (the key stays on the server). If AI is not connected, or the labels can't be read, Forma says so and uses the drawn shapes as before.
- Only a label within about 3 feet of a door is used. The name reads like "Pocket 2-8 (label: 2-8 POCKET)".

## Version 71 — line size next to the category
- The Line size slider is now in the tool row, beside Category and Category color, so you can make lines thicker or thinner while you draw. It is the same setting as before, so it applies to all measurements.
- The Label size slider and Reset label positions stay under the "Label size" button.

## Version 72 — printed labels name the door, and Find doors updates doors already marked
- A printed label now sets the door's name as well as its type. A door labelled POCKET is named from that label (for example "Pocket (label: POCKET)") instead of "Bypass door …" from its drawn panels.
- Running Find doors again on a sheet updates doors that are already marked, when a printed label says otherwise. A door whose type you set by hand (Door details) is left as you set it.
- The status line after Find doors says how many labels matched a door.
- Labels read from a drawn shape only ("(drawn)" in the AI name) are not used.

## Version 73 — label size under line size
- The Label size slider is now in the tool row, directly under Line size, so you can make the measurement labels bigger or smaller without opening a panel. Both sliders are kept small so the row does not grow much.
- The button that opens the panel is now "Label positions ▾". It holds Reset label positions, which returns every label to where it started.

## Version 74 — change or delete an item from the plan
- Click any approved line, door or cabinet mark on the plan and a small card opens beside it. Change its name, category, quantity (counted items), rate or deduction, or delete it, without going to the Review list or the estimate.
- Doors: the card has the door details (type, width, hand, style, category), the same as the Review list. A door's drawn swing or sliding track can now be clicked, not just its center point.
- Changes save as you make them. Closing the card (× or Escape) or clicking an empty part of the plan leaves the item as it is. Deleted items come back with Ctrl+Z.
- Measured lengths and areas still come from the drawing: change the line itself to change their quantity.
- A click on a line or door with the Select tool now reaches that item. Before, the click was taken by the drawing layer, so clicks on items often did nothing.

## Version 75 — the drawing follows the hand and the type
- Changing Swing hand to RH or LH in the card (or Door details in Review) now moves the swing on the plan to that side. The hinge and the width stay where they are.
- Changing a swing door to Pocket, Bypass, Barn or Bifold replaces its swing arc on the plan with that door's symbol.
- Changing a bypass, pocket, barn or bifold door to Hinged (swing) or Double draws a swing leaf for it, on the side the hand says. Before, the old symbol was removed and nothing was drawn.
- The hand follows the app's hand rule (push or pull) in the same way the door names do.

## Version 76 — doors open at an angle, and arcs that were not marked
- Find doors now finds a door open at any angle from 15 to 120 degrees, not only a door square to its wall. A door drawn about 50 degrees open was skipped before.
- Door-shaped arcs that Find doors still does not mark are not dropped. They show on the plan as orange dashed arcs, and Find doors says how many there are. Click one, type RH or LH, and it becomes a door with its swing drawn.
- Sheets read before this version need their PDF read once more to get these arcs. Find doors asks, and you can cancel.

## Version 77 — doors at 50 degrees, and printed labels you confirm
- Find doors now joins a door's leaf to its arc when they meet a few pixels apart (CAD drawings often stop short). Where the closed leaf and the open leaf both start at the hinge, the end that sits on a wall is the strike. This finds a door drawn about 50 degrees open that was skipped before, and draws it on the right side.
- Sheets read before this version are read once more when you run Find doors (choose the same PDF), so they use the newest finder. Cancel keeps the doors found so far.
- Printed door labels the AI reads show on the plan in orange. A label no longer changes a door by itself, because the AI can misread or invent label text. Click a label, check the printed text, and type it exactly as printed. The nearest door within 6 feet takes that type and width.

## Version 78 — drag, add and remove corners on traced lines and areas
- **Select a traced line or area** (Select tool, or click it in the list). Its corners show as white dots.
- **Drag a corner** to move it. The quantity and the label change as you drag. Ctrl+Z puts it back.
- **Double-click a corner** to remove it. A line keeps at least 2 corners, an area at least 3.
- **Double-click a side** to add a corner there. Double-click inside an area does nothing.
- **Cut-out lines** (✂) can be dragged, but corners cannot be added or removed. Redraw the line to change them.
- **Printed-dimension lines** (cabinet runs, room baseboard, AI-accepted lines) keep the footage they were read with. An edit adds or subtracts the change in length.
- **Room outlines** are closed loops. Drag the closing corner to move the whole outline; it cannot be removed.
- Measured lines and areas recalculate from their corners at the sheet's scale.
- Checks: `node --test` runs 99 tests, including the corner geometry in `tests/vertex.test.mjs`.

## Version 79 — scale presets and Windows / Walls categories

- **Scale presets:** the "Apply preset" button now uses the preset chosen beside it: ¼″, ⅛″, 3/16″, ⅜″, ½″, ¾″ or 1″ = 1′. Each preset sets feet per pixel to `(1 / paper inches per foot) / pixels per paper inch`. Existing ¼″ projects keep their saved scale source name. Applying a preset to a sheet that is already scaled asks first, because it recalculates that sheet's measurements.
- **Categories:** Windows and Walls are added to the category list and get their own colors. Bid-summary grouping leaves them under "Other" until a trade grouping is chosen.
- **Module split:** the preset math lives in `public/scale-presets.mjs`. The existing `public/scale.mjs` (printed-scale check) is unchanged.
- **Tests:** `node --test` runs 104 tests, all passing (`tests/scale-presets.test.mjs` adds 5).
