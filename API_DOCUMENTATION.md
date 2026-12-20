# HTTP API

Base path /api on the same origin. Include X-ProjectHub: 1 on every POST. Use application/json except for multipart version uploads. A successful login or registration sets ph, an HttpOnly session cookie sent automatically by the browser. No bearer token or CORS configuration required. Errors provide a message string.

| Method and route | Inputs and behavior |
|---|---|
| GET /health | Database-backed status OK |
| GET /state | Anonymous department choices or authenticated user, projects and notices. Administrators also receive users, departments and settings |
| POST /auth/register | name, email, password, department ID, optional enrollment. Always student, returns 201 |
| POST /auth/login | email, password |
| POST /auth/logout | Clears cookie and deletes session |
| POST /read | Marks current notices read |
| POST /projects | Student title, description, category, deadline as YYYY-MM-DD. Returns id |
| POST /projects/:id/member | Owner adds active student by email while open |
| POST /projects/:id/task | Member submits person ID and title |
| POST /projects/:id/toggle | Assignee sends task ID in task to complete or reopen |
| POST /projects/:id/assign | Admin sends guide ID and deadline. Clears outstanding extension |
| POST /projects/:id/extension | Member sends later extension date and reason |
| POST /projects/:id/resolve | Guide or admin sends choice Grant or Decline |
| POST /projects/:id/version | Member sends multipart projectFile and versionNotes, clears pending extension. Max 10 MiB. PDF, ZIP, DOCX, PPTX, JPEG, PNG or UTF-8 text |
| GET /projects/:id/files/:number | Authorized binary attachment |
| POST /projects/:id/review | Assigned guide sends number, decision, feedback and scores ordered as in the version rubric |
| POST /admin/user | Registration fields and role student or faculty |
| POST /admin/access | Toggle non-admin id and revoke sessions |
| POST /admin/department | Unique name |
| POST /admin/rename | Department id and name |
| POST /admin/settings | days 1–60 and rubric array of 1–12 unique name and max pairs, each maximum 1–100 |

Successful writes normally return 200 with an ok flag or id. For a one-criterion 20-point rubric, a review body could be

```json
{"number":1,"decision":"Revision","feedback":"Include the test protocol.","scores":[{"points":12,"note":"Missing baseline"}]}
```

Approved and Rejected are the other decisions. Each entry needs whole points within its maximum. The server derives total and maximum. State projects contain members, tasks, versions, reviews, events, next and overdue. File bytes are excluded. Review history is read-only.

Expect 400 for invalid fields, 401 for expired or invalid login, 403 for forbidden operations, 404 for unavailable resources, 409 for conflicts, 413 for size violations and 429 for rate limits. Login and registration share 30 requests per ten minutes per IP. Upload limit is 12 per minute per IP. All local profiles typically share the same address.
