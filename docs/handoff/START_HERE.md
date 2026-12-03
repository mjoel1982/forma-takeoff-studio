# Forma Takeoff Studio — transfer package

Prepared November 7, 2026 for Joe Morales, Forma Cabinetry.

This package interprets the requested “SIP file” as a ZIP archive for transfer to Claude or another development/cloud environment. It covers the Plan Takeoff App described in this conversation, not Forma Shop Manager or the public cabinetry marketing website.

## What is included
- `source-sites-v13/`: recovered, actual tracked source from the saved Sites version 13. This is not newly generated replacement code.
- `PROJECT_HISTORY_AND_REQUIREMENTS.md`: consolidated scope and requested behavior.
- `STATUS_AND_BACKLOG.md`: implemented/reported work versus unresolved work.
- `TRANSFER_AND_DATA.md`: migration constraints, data format, secure setup, and verification plan.
- `CLAUDE_HANDOFF.md`: starting instructions for the receiving developer or AI.
- `PROVENANCE.json` and `SHA256SUMS.txt`: source identity and package integrity.
- `REPLIT_STATUS.md`: retrieval outcome for the newer separate Replit implementation.

## Important completeness limits
This is a source-and-context handoff, NOT a complete production/data backup. The newer Replit source is not included unless explicitly listed in REPLIT_STATUS.md. Browser-local projects, original blueprint PDFs, a Replit database dump, uploaded plan files, API secrets, and a full verbatim chat export are not included. Requirements and history are reconstructed from the available conversation, not every inaccessible conversation.

Older temporary workspace files were removed by workspace maintenance. The saved Sites Git source was recovered successfully. That source is version 13, commit c5f0d2b4720913dfb77b7747f530f9b02dce16a6. It is not proof of the latest Replit implementation.

## Quick use
1. Download and extract this ZIP.
2. Give the receiving developer/Claude START_HERE.md, CLAUDE_HANDOFF.md, and the source directory. If the destination cannot read ZIP uploads, attach the extracted files it supports.
3. Obtain the newer Replit source and actual data exports before choosing which implementation to continue.
4. Keep existing apps and backups intact until a migrated project has been opened, checked, and saved successfully.

## Checks performed for this package
Recovered source syntax: `node --check public/app.js` passed.
Recovered server tests: `node --test tests/analysis.test.mjs` passed all four tests. These use a mocked provider; no paid OpenAI analysis was run.
No fresh end-to-end build, signed-in upload test, current Replit repair verification, or real-plan AI accuracy benchmark is asserted by this package.
