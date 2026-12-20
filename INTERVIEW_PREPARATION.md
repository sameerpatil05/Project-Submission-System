# Defending ProjectHub 2.0

## A 60-second explanation

ProjectHub helps students and faculty agree on which submission is being evaluated. Each project has one team, one optional guide and a sequence of numbered documents. A guide can request changes with criterion-level feedback. The student uploads a replacement and both versions stay available with their own scores. I kept the original Express and JavaScript approach and moved the local data model to embedded PostgreSQL. That lets the application save a document, its rubric and activity together and enforce relationships in the database. The server checks membership or assignment before returning a file. Admins manage guide assignments, accounts and review policy. I tested the complete revision workflow over HTTP, restarted the server to verify persistence and exercised all three dashboards in Chrome. The most important limitation is scale. This build runs one local process and loads authorized metadata together.

## Demonstrate before discussing design

Sign in as the student. Show the revision on Campus shuttle tracker. Upload a short text report with a concrete change note. Switch to faculty, download the version and score it. Return as student to compare feedback. As admin, show the rubric and workload. Explain that settings changes apply to subsequent uploads. Use the test files to demonstrate negative cases without altering demo data.

## 25 questions and answers

1. **What problem is worth solving?** A grade in a spreadsheet and attachments in email can refer to different revisions. A composite project and version reference makes the evaluated artifact explicit.
2. **Why keep Express?** The original had a useful single-origin HTTP server, upload field convention and student workflows. Express 5 also hands rejected async handlers to error middleware.
3. **Why plain JavaScript?** The app has a modest set of views. Shared render functions and one API wrapper avoid a build pipeline. Rerendering the entire view can lose focus or unsaved inputs, which would motivate finer-grained components.
4. **Was MongoDB inherently unsuitable?** No. The original used separate writes with duplicated state. PostgreSQL offered foreign keys, composite uniqueness and simple local transactions for this relational workflow.
5. **What is PGlite?** An embedded PostgreSQL build. Here it persists to a directory and works inside Node. It simplifies setup while requiring a single process per data directory.
6. **How do you avoid breaking existing data?** Read old exports into an empty target within one transaction. Keep the originals, reject missing documents and validate counts before switching. Only synthetic exports were tested.
7. **Where is the team table?** One project has one team. The members join table links projects to users. Add teams separately only if they must persist across projects.
8. **What protects task ownership?** A composite foreign key ties a task to an actual project membership. The update query additionally requires the signed-in assignee.
9. **How is a session created?** After bcrypt verification, the server generates a random token and stores its digest with an eight-hour expiry. The browser receives an HttpOnly Strict cookie. Logout or account suspension revokes sessions.
10. **Can a student send role admin?** The public handler calls registration with the default student role. Only the protected admin path can choose faculty or student. The test verifies an attempted role override.
11. **Why check role and resource?** Faculty privileges alone say nothing about which project is assigned. The visibility query matches the guide ID. Students require a membership row and administrators have oversight.
12. **What did you change about file access?** Public static uploads became authorized attachment responses. The server checks extension and basic signature, caps size and never uses a submitted path as a filesystem destination.
13. **What is still risky about uploads?** A valid signature cannot prove safety. DOCX and PPTX share ZIP headers. For institutional use I would quarantine objects, scan them and stream downloads from private storage.
14. **How does versioning work?** A draft has no version. The first upload creates number one. A revision request allows another row with the next number. The latest row determines current status, while earlier files remain unchanged.
15. **What if two users submit at once?** The embedded connection serializes the checked write transactions. After one upload the project is pending. The second is refused. The composite key also rejects duplicate numbers. A pooled server would need a project row lock and a recheck.
16. **What prevents a stale grade?** The review includes the version number. The service compares it to the latest pending version inside the transaction and returns a conflict for stale work.
17. **How is grading configured?** Admins set names and maximum marks. Each version copies that configuration when submitted. Editing settings cannot rescale existing work.
18. **How is the result calculated?** Match scores by criterion order, validate each whole number from zero through its maximum, then sum points and maxima. A score of 36 out of 40 is 90 percent. The dashboard averages normalized latest reviewed scores.
19. **Why require feedback?** A decision alone does not tell a student what to correct. Every evaluation requires overall feedback and permits criterion notes. The tool cannot ensure the educational quality of a comment.
20. **How do you calculate overdue work?** The server uses the UTC end of the submission date or a review timestamp determined at upload. A pending version switches the next action to faculty. Late submissions remain possible.
21. **How do notifications avoid duplicates?** Events have unique IDs. Deadline reminders have stable project and timestamp keys. A composite primary key stores read receipts per user. Freshness depends on navigation or reload.
22. **Can you quantify individual contribution?** Tasks show assignments, self-reported completion time and reopening history. They cannot establish effort or quality.
23. **Which performance problem would appear first?** The state endpoint loads accessible metadata and matches it by project. Large histories increase response size and processing. Measure query time and payloads, then page projects and fetch detail on demand.
24. **What was hard to verify?** A successful upload says little about authorization or durability. The integration test tries an unrelated account, invalid marks and stale reviews, then restarts the process and downloads the approved version.
25. **What would you change before deployment?** Use managed PostgreSQL, coordinated migrations, private scanned storage, verified identities, TLS, distributed rate limits, backup restore drills and monitoring. Measure demand before introducing queues or replicas.

## Claims to avoid

Do not claim real university adoption, measured productivity gains, independently certified security or a deployed service. Distinguish verified synthetic tests from production behavior. Be ready to show where you would change one transition and how you would extend its tests.
