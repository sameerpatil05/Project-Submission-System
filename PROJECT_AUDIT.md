# ProjectHub • source audit before implementation

Inspected the extracted outer and nested trees. Hash comparison of frontend and backend files outside dependencies found differences in .env, server.js and config/db.js. Both ship installed packages and a student ZIP. Neither includes a Mongo dump. Readme.md is a directory. Root has a lockfile without a runnable package. Backend npm start and dev use Node and nodemon. PORT, MONGO_URI, JWT_SECRET and JWT_EXPIRE are environment inputs. Treat bundled credentials as exposed and rotate them. No credentials or private archives belong in the release.

## Request map under /api
- index.html and auth.js use POST auth/register and login. auth/me and auth/teachers are protected GET helpers. bcrypt cost 10, JWT Bearer verification and user lookup, localStorage user and token. Registration accepts the caller's role including teacher.
- Student dashboard loads GET projects/stats and projects/my, detail via projects/:id and reviews/:projectId, POST projects/:id/version. Upload page POST projects with projectFile multipart.
- Teacher dashboard loads GET projects (status/search), stats and reviews/teacher/all. PUT projects/:id/assign self-assigns. POST reviews/:projectId on dashboard and review page, PUT and DELETE reviews/single/:reviewId by author. PUT projects/:id/status and DELETE projects/:id exposed via API helpers. Teachers have global project access including deletion. Students have owner checks on detail, versions, deletion and review reads. No administrator.
- Express 4 serves five HTML pages, shared CSS, seven scripts and public /uploads. GET health always returns OK. Outer server catches unknown API paths, inner GET fallback serves HTML even for missing APIs. Neither awaits connection before listening. Outer logs DB errors and continues, nested exits. Vercel rewrite cannot provide durable local uploads.

## Data and UI findings
Mongoose User has unique email and optional enrollment and department. Project references student and optional teacher, embeds file versions and separately tracks latest number, marks and status. Review references teacher, student, project and a numeric version. No enforced foreign keys or unique version pairs. Separate writes can diverge. Editing older reviews overwrites current marks, deleting reviews leaves stale results, resubmission retains marks. Project removal can strand files and reviews. Multer trusts MIME and writes before ownership checks. Public paths bypass permissions. Windows paths split on forward slash can break downloads. Broad CORS, raw errors and user-controlled regex need removal.

Repeated modal, escaping, spinner and alert helpers across dashboard scripts. HTML strings and inline handlers mix data with markup. Student feedback makes a request per project. Upload progress is simulated. Deadline rounding misses recent overdue items. No teams, rubric snapshots, extension workflow, notifications, immutable history or reproducible tests.

Static audit only for original. Avoided running packaged dependencies or contacting unknown configured services. No claims about original live console or remote data.

## Implementation order
Keep Express, same-origin /api request wrapper, bcrypt compatibility, multipart projectFile, version notes and role dashboards. Replace fragile cross-document consistency with transactional PostgreSQL via PGlite for a single local process. Import offline into an empty target. Separate project registration from submissions. Scope every resource by team or assignment. Replace self-assignment and destructive grading edits with administrator assignment and immutable decisions. Build shared responsive views, exercise real HTTP workflows, verify a fresh start and document limitations.
