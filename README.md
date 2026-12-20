# ProjectHub 2.0
Live link: https://project-submission-system-1.onrender.com/
[Publish the read-only dashboard preview or configure a full test server](PUBLISH.md). The docs folder contains synthetic sample data only.

An academic project workspace for student teams, faculty guides and administrators. A student can see exactly which document was assessed, why changes were requested, and whether a replacement is awaiting review. A guide can find pending work without searching an inbox.

![Student overview](screenshots/student.png)

## Run locally

Use Node 22.20+ and npm from the directory containing package.json. In Windows PowerShell use npm.cmd if script execution is disabled.

```sh
npm ci
npm run seed
npm start
```

Open [ProjectHub](http://127.0.0.1:5000). One process serves the UI, API and embedded PostgreSQL. No separate database server, frontend build or API key. Save the temporary demo password printed on first seed. Seed includes migrations. Run it **before** registering anyone. It skips populated databases.

| Role | Demo email | Try this |
|---|---|---|
| Student lead | student@hub.test | Upload a revised Campus shuttle tracker document |
| Team member | dev@hub.test | View shared versions and tasks |
| Other student | aisha@hub.test | Start with an empty dashboard |
| Faculty | faculty@hub.test | Review that version using the stored rubric |
| Administrator | admin@hub.test | Assign a guide, change the review window and inspect workload |

All demo accounts use the generated local password. Set DEMO_PASSWORD privately before first seed to choose one. Use separate browser profiles or sign out between roles. Reload to see another user's changes.

## Product tour

- Register a student, create a project, add registered students by email, assign tasks and track completion and reopening events.
- Submit dated documents with change notes. Request an extension, compare earlier versions and read feedback. The notification inbox combines project activity with approaching deadlines.
- Review assigned projects, download private files, award criterion scores and request revision, approve or reject with reasons.
- Manage departments and account access, assign faculty, configure future evaluations, monitor review load and approval rates. Search, sort, filter and page through projects.

## Engineering

Plain JavaScript ES modules, HTML, CSS, Inter and Lucide. Express 5 handles HTTP, Multer handles multipart, bcryptjs hashes passwords and PGlite runs PostgreSQL locally. A scoped read model drives the views. Version writes, score calculation and activity updates run in transactions. Projects have team memberships and numbered versions. Reviews point to a specific version through a composite foreign key. Binary files live in the same database as their metadata.

## Screenshots

[Sign in](screenshots/login.png) · [Student](screenshots/student.png) · [Faculty](screenshots/faculty.png) · [Admin](screenshots/admin.png) · [Mobile detail](screenshots/mobile.png)

## Verification

Run `npm test` for integration and offline migration tests. With Chrome installed, `node tests/browser.js` exercises browser workflows and rewrites the five screenshots with synthetic data.

## Limitations and next steps

Single-process local portfolio build. Stop it before running other commands on the same data directory. A full authorized metadata snapshot and in-memory file handling suit small cohorts. For larger deployments use hosted PostgreSQL, paged projections, streamed object storage with malware scanning and monitored backups. Public student email ownership is unverified. Team leads add existing accounts directly. Add institutional identity, invitation acceptance, password recovery and audit retention policy before live use. Deadlines flag lateness and allow late work. Approved and rejected versions are terminal. Task histories are self-reported. No deployment, email delivery or external analytics.

## Study guide

[Source audit](PROJECT_AUDIT.md) · [Setup and import](SETUP_GUIDE.md) · [Architecture](ARCHITECTURE.md) · [Schema](DATABASE_SCHEMA.md) · [API](API_DOCUMENTATION.md) · [Testing](TESTING.md) · [Interview preparation](INTERVIEW_PREPARATION.md)

