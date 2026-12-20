# Reproducing verification

Use Node 22.20+ after npm ci. Stop other tests using ports 15879 or 15880. Test scripts use generated accounts and fresh OS temporary data directories. They leave these synthetic databases in the temporary folder. No real credentials are needed.

## Automated HTTP and persistence tests

Run `npm test`. The two Node test cases contain multiple assertions. Allow a few minutes on slower systems.

- tests/workflow.test.js starts a seeded child process, registers a student including a privileged role field and verifies the account is still a student. Exercises logout, login, faculty and admin, lead and second member visibility, blocked assignment and settings changes, unassigned review, guide assignment and extension approval. It rejects mismatched PDF bytes and outsider downloads. It tests invalid marks, student review denial, revision feedback, member resubmission, stale version rejection, approval and blocked terminal upload. It terminates and starts a new process against the same directory, then checks status, total, two reviews, earlier status and downloaded contents.
- tests/import.test.js creates synthetic legacy JSON and a missing document, confirms failure, supplies the file, imports, rejects duplicate import and checks historical marks and faculty quarantine.

## Real browser

`node tests/browser.js` requires installed Google Chrome. It launches headless Chrome with isolated pages, records console errors and warnings, page exceptions and HTTP errors, and writes screenshots. Exercises all three dashboard logins, detail pages, 390px student navigation, search, project creation and text upload, publishing faculty revision feedback, updating the admin review window and opening the account form.

## Additional manual acceptance checks

Try a team member assignment and reopening, disabled account login, all supported file formats near the limit, duplicate department names, rejected submissions, multi-page results, and extension refusal. Inspect keyboard focus, announcements and screen-reader output. These are additional checks, outside the automated results. No claim of cross-browser compatibility testing, load testing, real-data migration or production hardening.
