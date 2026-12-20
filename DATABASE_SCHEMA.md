# PostgreSQL storage

See [001.sql](backend/001.sql) for exact DDL. The migrations ledger and transaction initialize version 1 once. Add future numbered migrations in db.js, with a ledger check per version. Back up while stopped, rehearse on a copy, then verify counts and foreign keys. Restore the prior copy if rollback of a committed change is needed.

| Relation | Identity and constraints |
|---|---|
| departments | Serial id, unique nonblank name |
| users | Unique lowercase email, bcrypt digest, checked role, department FK, active flag and optional enrollment |
| sessions | Digest key, indexed person FK, expiry |
| settings | Singleton with 1–60 review days and nonempty rubric JSON array |
| projects | Owner and indexed optional faculty FKs, category, deadline, extension request and reason |
| members | Project and person composite key plus reverse lookup index |
| versions | Project and positive number composite key, author, upload and review timestamps, nonempty bytea, filename, notes, rubric and constrained status |
| reviews | Version pair FK, reviewer, decision, feedback, JSON scores, total bounded by maximum and version lookup index |
| tasks | Composite FK to membership, creation and nullable completion time |
| events | Project and actor FKs, timestamp, ordered project index |
| receipts | User and notification key prevent duplicate acknowledgements |

One project owns one team. Version number and status come from the latest version. No separate mutable project mark. No review means no score. A review is allowed once per pending version through the service. Historical imports can retain multiple teacher reviews. Application checks enforce role-specific references, criterion bounds and transition rules. Events have no update or delete routes. A database operator can still modify records. File downloads query the same project and version pair after checking visibility.
