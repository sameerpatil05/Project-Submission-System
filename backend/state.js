import { rows, one } from "./db.js";
import { visible } from "./projects.js";
export const departments = (tx) =>
  rows(tx, "SELECT * FROM departments ORDER BY name");
export async function state(tx, user) {
  const projects = await visible(tx, user);
  const ids = projects.map((p) => p.id);
  const related = (sql) => rows(tx, sql, ids);
  const members = await related(
    "SELECT project,person,name FROM members JOIN users ON person=id WHERE project=ANY($1) ORDER BY joined",
  );
  const tasks = await related(
    "SELECT * FROM tasks WHERE project=ANY($1) ORDER BY id",
  );
  const versions = await related(
    "SELECT project,number,created,due,filename,notes,status,rubric,author FROM versions WHERE project=ANY($1) ORDER BY number DESC",
  );
  const reviews = await related(
    "SELECT r.*,u.name FROM reviews r JOIN users u ON reviewer=u.id WHERE project=ANY($1) ORDER BY r.id DESC",
  );
  const events = await related(
    "SELECT e.*,u.name FROM events e JOIN users u ON actor=u.id WHERE project=ANY($1) ORDER BY e.id DESC",
  );
  const seen = new Set(
    (await rows(tx, "SELECT key FROM receipts WHERE person=$1", user.id)).map(
      (r) => r.key,
    ),
  );
  const notices = events
    .filter(
      (e) =>
        e.message.startsWith("Submitted version ") ||
        (e.actor !== user.id &&
          !/^(Completed |Reopened |Registered |Assigned “)/.test(e.message)),
    )
    .map((e) => ({ ...e, key: String(e.id) }));
  for (const p of projects) {
    for (const [key, items] of Object.entries({
      members,
      tasks,
      versions,
      reviews,
      events,
    }))
      p[key] = items.filter((i) => i.project === p.id);
    p.next =
      p.status === "Pending"
        ? p.due
        : ["Revision", "Draft", "Reviewed"].includes(p.status)
          ? new Date(+p.deadline + 86400000 - 1)
          : null;
    p.overdue = !!p.next && p.next < Date.now();
    if (
      p.next &&
      !p.overdue &&
      p.next - Date.now() <= 3 * 86400000 &&
      (user.role === "admin" ||
        (user.role === "faculty") === (p.status === "Pending"))
    )
      notices.unshift({
        project: p.id,
        key: "due" + p.id + "-" + p.next.toISOString(),
        message:
          (p.status === "Pending" ? "Review" : "Submission") +
          " due within three days",
        created: p.next,
      });
  }
  for (const n of notices) n.read = seen.has(n.key);
  const admin =
    user.role === "admin"
      ? {
          users: await rows(
            tx,
            "SELECT id,name,email,role,active,department,enrollment FROM users ORDER BY name",
          ),
          departments: await departments(tx),
          settings: await one(tx, "SELECT * FROM settings"),
        }
      : {};
  return { user, projects, notices, ...admin };
}
