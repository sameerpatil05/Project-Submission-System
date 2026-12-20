import { one, rows } from "./db.js";
import { check, str, int, date, file } from "./validation.js";
export function allow(u, ...roles) {
  check(roles.includes(u.role), "Permission denied", 403);
}
export const event = (tx, p, u, message) =>
  one(
    tx,
    "INSERT INTO events(project,actor,message) VALUES($1,$2,$3)",
    p,
    u,
    message,
  );
export async function visible(tx, u, id = null) {
  return rows(
    tx,
    `SELECT p.*,g.name as faculty,s.name as student,v.number,v.due,coalesce(v.status,'Draft') status
 FROM projects p JOIN users s ON s.id=p.owner LEFT JOIN users g ON g.id=p.guide
 LEFT JOIN LATERAL (SELECT number,status,due FROM versions WHERE project=p.id ORDER BY number DESC LIMIT 1) v ON true
 WHERE ($1::int IS NULL OR p.id=$1) AND ($2='admin' OR ($2='faculty' AND p.guide=$3) OR ($2='student' AND EXISTS(SELECT FROM members WHERE project=p.id AND person=$3))) ORDER BY p.id DESC`,
    id,
    u.role,
    u.id,
  );
}
export async function accessible(tx, u, id) {
  const [p] = await visible(tx, u, int(id));
  check(p, "Project unavailable", 404);
  return p;
}
export async function create(tx, u, b) {
  allow(u, "student");
  const { id } = await one(
    tx,
    "INSERT INTO projects(title,description,category,deadline,owner) VALUES($1,$2,$3,$4,$5) RETURNING id",
    str(b.title, 120),
    str(b.description),
    str(b.category, 60),
    date(b.deadline),
    u.id,
  );
  await one(tx, "INSERT INTO members(project,person) VALUES($1,$2)", id, u.id);
  await event(tx, id, u.id, "Registered the project");
  return { id };
}
export function evaluate(rubric, values) {
  check(
    Array.isArray(values) && values.length === rubric.length,
    "Complete the rubric",
  );
  let total = 0,
    maximum = 0;
  const scores = rubric.map(({ name, max }, i) => {
    const points = int(values[i]?.points, max, 0);
    maximum += max;
    total += points;
    return {
      name,
      max,
      points,
      note: values[i]?.note ? str(values[i].note, 500) : "",
    };
  });
  return { scores, total, maximum };
}
export async function change(tx, u, p, action, b, f) {
  const id = p.id;
  const log = (message) => event(tx, id, u.id, message);
  const editable = ["Draft", "Revision", "Reviewed"].includes(p.status);
  switch (action) {
    case "assign": {
      allow(u, "admin");
      const guide = await one(
        tx,
        "SELECT name FROM users WHERE id=$1 AND role='faculty' AND active",
        int(b.guide),
      );
      check(guide, "Select active faculty");
      await one(
        tx,
        "UPDATE projects SET guide=$2,deadline=$3,extension=null,reason=null WHERE id=$1",
        id,
        b.guide,
        date(b.deadline),
      );
      return log("Assigned " + guide.name + " • deadline " + b.deadline);
    }
    case "member": {
      allow(u, "student");
      check(p.owner === u.id, "Only the team lead can add students", 403);
      check(editable, "Membership closed", 409);
      const student = await one(
        tx,
        "SELECT id,name FROM users WHERE email=$1 AND role='student' AND active",
        str(b.email, 254).toLowerCase(),
      );
      check(student, "No active student with this email");
      await one(
        tx,
        "INSERT INTO members(project,person) VALUES($1,$2)",
        id,
        student.id,
      );
      return log("Added " + student.name + " to the team");
    }
    case "task": {
      allow(u, "student");
      const member = await one(
        tx,
        "SELECT name FROM members JOIN users ON person=id WHERE project=$1 AND person=$2 AND active",
        id,
        int(b.person),
      );
      check(member, "Select a member");
      await one(
        tx,
        "INSERT INTO tasks(project,person,title) VALUES($1,$2,$3)",
        id,
        b.person,
        str(b.title, 140),
      );
      return log("Assigned “" + b.title + "” to " + member.name);
    }
    case "toggle": {
      allow(u, "student");
      const task = await one(
        tx,
        "UPDATE tasks SET completed=CASE WHEN completed IS NULL THEN now() ELSE null END WHERE id=$1 AND project=$2 AND person=$3 RETURNING *",
        int(b.task),
        id,
        u.id,
      );
      check(task, "Only the assignee can update this task", 403);
      return log((task.completed ? "Completed " : "Reopened ") + task.title);
    }
    case "extension": {
      allow(u, "student");
      check(
        editable && !p.extension && Date.parse(date(b.extension)) > +p.deadline,
        "Request a later date on an open project",
      );
      await one(
        tx,
        "UPDATE projects SET extension=$2,reason=$3 WHERE id=$1",
        id,
        b.extension,
        str(b.reason),
      );
      return log("Requested an extension to " + b.extension + " • " + b.reason);
    }
    case "resolve": {
      allow(u, "faculty", "admin");
      check(
        p.extension && ["Grant", "Decline"].includes(b.choice),
        "No valid request",
      );
      await one(
        tx,
        "UPDATE projects SET deadline=CASE WHEN $2 THEN extension ELSE deadline END,extension=null,reason=null WHERE id=$1",
        id,
        b.choice === "Grant",
      );
      return log(
        b.choice === "Grant"
          ? "Extended deadline to " + p.extension
          : "Declined extension",
      );
    }
    case "version": {
      allow(u, "student");
      check(editable, "Upload only a draft or requested revision", 409);
      const n = (p.number || 0) + 1;
      await one(
        tx,
        "INSERT INTO versions(project,number,author,due,filename,bytes,notes,rubric) SELECT $1,$2,$3,now()+days*interval '1 day',$4,$5,$6,rubric FROM settings",
        id,
        n,
        u.id,
        file(f),
        f.buffer,
        str(b.versionNotes),
      );
      await one(
        tx,
        "UPDATE projects SET extension=null,reason=null WHERE id=$1",
        id,
      );
      return log("Submitted version " + n);
    }
    case "review": {
      allow(u, "faculty");
      check(
        p.status === "Pending" && p.number === int(b.number),
        "This version is no longer pending",
        409,
      );
      check(
        ["Revision", "Approved", "Rejected"].includes(b.decision),
        "Choose a decision",
      );
      const { rubric } = await one(
        tx,
        "SELECT rubric FROM versions WHERE project=$1 AND number=$2",
        id,
        p.number,
      );
      const { scores, total, maximum } = evaluate(rubric, b.scores);
      await one(
        tx,
        "INSERT INTO reviews(project,number,reviewer,decision,feedback,scores,total,maximum) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        id,
        p.number,
        u.id,
        b.decision,
        str(b.feedback),
        JSON.stringify(scores),
        total,
        maximum,
      );
      await one(
        tx,
        "UPDATE versions SET status=$3 WHERE project=$1 AND number=$2",
        id,
        p.number,
        b.decision,
      );
      return log(
        (b.decision === "Revision" ? "Requested revisions for" : b.decision) +
          " version " +
          p.number +
          " • " +
          total +
          "/" +
          maximum,
      );
    }
    default:
      check(false, "Unknown project action", 404);
  }
}
