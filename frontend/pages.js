import {
  esc,
  btn,
  form,
  panel,
  empty,
  field,
  select,
  formatDate,
  badge,
  day,
  personFields,
} from "./components.js";
import { heading } from "./dashboard.js";
export const createForm = () =>
  form(
    "projects",
    field("Project title", "title") +
      field("Project overview", "description", "textarea") +
      field("Category", "category") +
      field("Submission deadline (UTC)", "deadline", "date"),
    "Register project",
  );
export function reviewForm(p) {
  const v = p.versions[0];
  return form(
    "projects/" + p.id + "/review",
    `<input type="hidden" name="number" value="${v.number}">` +
      v.rubric
        .map(
          (r, i) =>
            `<div class="criterion">${field(esc(r.name) + " / " + r.max, "points" + i, "number", "", `min="0" max="${r.max}"`)}<label>Criterion feedback<input name="note${i}" maxlength="500"></label></div>`,
        )
        .join("") +
      select(
        "Decision",
        "decision",
        ["Revision", "Approved", "Rejected"].map((id) => ({ id, name: id })),
      ) +
      field("Feedback and reasons", "feedback", "textarea"),
    "Publish evaluation",
  );
}
export function detail(d, p) {
  if (!p) return empty("Project unavailable.");
  const u = d.user,
    student = u.role === "student",
    admin = u.role === "admin";
  const open = ["Draft", "Revision", "Reviewed"].includes(p.status);
  const path = "projects/" + p.id + "/";
  const versionList = p.versions
    .map(
      (v) =>
        `<div class="version"><h3>Version ${v.number} ${badge(v)}</h3><p>${esc(v.notes)}</p><a href="/api/${path}files/${v.number}">↓ ${esc(v.filename)}</a><small>${esc(p.members.find((m) => m.person === v.author)?.name)} · ${new Date(v.created).toLocaleString()}</small>${p.reviews
          .filter((r) => r.number === v.number)
          .map(
            (r) =>
              `<div class="feedback"><strong>${esc(r.name)} · ${esc(r.decision)} · ${r.total ?? "—"}/${r.maximum}</strong><p>${esc(r.feedback)}</p>${r.scores.map((s) => `<div class="score">${esc(s.name)} <b>${s.points}/${s.max}</b></div>${s.note ? `<small>${esc(s.note)}</small>` : ""}`).join("")}</div>`,
          )
          .join("")}</div>`,
    )
    .join("");
  const upload =
    student && open
      ? panel(
          "Submit version " + ((p.number || 0) + 1),
          form(
            path + "version",
            field("What changed?", "versionNotes", "textarea") +
              field(
                "Document · 10 MiB max",
                "projectFile",
                "file",
                "",
                'accept=".txt,.pdf,.docx,.zip,.pptx,.png,.jpg,.jpeg"',
              ) +
              "<small>PDF, Office (DOCX or PPTX), ZIP, text, PNG or JPEG</small>",
            "Upload submission",
          ),
        )
      : "";
  const assign = admin
    ? panel(
        "Manage project",
        form(
          path + "assign",
          select(
            "Faculty guide",
            "guide",
            d.users.filter((x) => x.role === "faculty" && x.active),
            p.guide,
          ) + field("Deadline", "deadline", "date", day(p.deadline)),
          "Save assignment",
        ),
      )
    : "";
  const extension = p.extension
    ? `<p>Requested until ${formatDate(p.extension)} · ${esc(p.reason)}</p>` +
      (student
        ? ""
        : form(
            path + "resolve",
            select("Decision", "choice", [
              { id: "Grant", name: "Grant" },
              { id: "Decline", name: "Decline" },
            ]),
            "Resolve request",
          ))
    : student && open
      ? `<details><summary>Request extension</summary>${form(path + "extension", field("Later date", "extension", "date") + field("Reason", "reason"), "Request extension")}</details>`
      : "";
  const team = panel(
    "Team",
    p.members
      .map(
        (m) => `<p>${esc(m.name)} ${m.person === p.owner ? " · Lead" : ""}</p>`,
      )
      .join("") +
      (u.id === p.owner && open
        ? `<details><summary>Add team member</summary>${form(path + "member", field("Registered student email", "email", "email"), "Give project access")}</details>`
        : ""),
  );
  const tasks = panel(
    "Responsibilities",
    p.tasks
      .map(
        (t) =>
          `<div class="entry">${esc(t.title)}<small>${esc(p.members.find((m) => m.person === t.person).name)} · ${t.completed ? "Completed " + formatDate(t.completed) : "Open"}</small>${t.person === u.id ? btn(t.completed ? "Reopen" : "Complete", "toggle/" + t.id, "light") : ""}</div>`,
      )
      .join("") +
      (student
        ? `<details><summary>Assign task</summary>${form(
            path + "task",
            field("Responsibility", "title") +
              select(
                "Assignee",
                "person",
                p.members.map((m) => ({ ...m, id: m.person })),
              ),
            "Add task",
          )}</details>`
        : ""),
  );
  return (
    '<a href="#projects">← Projects</a>' +
    heading(
      esc(p.title),
      esc(p.category) + " · " + esc(p.faculty || "Guide not assigned"),
      u.role === "faculty" && p.status === "Pending"
        ? btn("Evaluate v" + p.number, "review")
        : badge(p),
    ) +
    `<div class="columns"><div>${panel("Overview", "<p>" + esc(p.description) + "</p>")}${upload}${panel("Submissions & feedback", versionList || empty("No files submitted."))}${panel("Activity timeline", p.events.map((e) => `<div class="timeline">${esc(e.message)}<small>${esc(e.name)} · ${new Date(e.created).toLocaleString()}</small></div>`).join(""))}</div><div>${panel("Deadlines", `<p>Submission · ${formatDate(p.deadline)} UTC</p>${p.status === "Pending" ? "<p>Review · " + new Date(p.due).toLocaleString() + "</p>" : ""}${p.overdue ? '<strong class="late">Overdue</strong>' : ""}${extension}`)}${assign}${team}${tasks}</div></div>`
  );
}
export function criterion(r = {}) {
  return `<div class="criterion">${field("Criterion", "criterion", "text", r.name)}${field("Max marks", "max", "number", r.max, 'min="1" max="100"')}${btn("Remove", "remove", "ghost")}</div>`;
}
export function adminPage(d, page) {
  if (page === "settings")
    return (
      heading(
        "Evaluation settings",
        "Changes apply to future submissions only.",
      ) +
      panel(
        "Review policy",
        form(
          "admin/settings",
          field(
            "Days to review",
            "days",
            "number",
            d.settings.days,
            'min="1" max="60"',
          ) +
            '<div id="criteria">' +
            d.settings.rubric.map(criterion).join("") +
            "</div>" +
            btn("Add criterion", "criterion", "light"),
          "Save policy",
        ),
      )
    );
  return (
    heading(
      "Directory",
      "Manage accounts and departments.",
      btn("Add account", "account", "", "user-plus"),
    ) +
    `<div class="columns"><div>${panel("People", d.users.map((u) => `<div class="entry">${u.role !== "admin" ? btn(u.active ? "Disable" : "Enable", "access/" + u.id, "light right") : ""}<strong>${esc(u.name)}</strong> · ${u.role}<small>${esc(u.email)} · ${esc(d.departments.find((dep) => dep.id === u.department)?.name)} ${esc(u.enrollment)}</small></div>`).join(""))}</div><div>${panel("Departments", d.departments.map((dep) => `<details><summary>${esc(dep.name)}</summary>${form("admin/rename", `<input type="hidden" name="id" value="${dep.id}">` + field("Name", "name", "text", dep.name), "Rename")}</details>`).join("") + form("admin/department", field("New department", "name"), "Add department"))}</div></div>`
  );
}
export const accountForm = (d) =>
  form(
    "admin/user",
    select("Role", "role", [
      { id: "student", name: "Student" },
      { id: "faculty", name: "Faculty" },
    ]) + personFields(d),
    "Create account",
  );
