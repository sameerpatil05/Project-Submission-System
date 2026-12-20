import {
  esc,
  btn,
  icon,
  panel,
  empty,
  formatDate,
  badge,
  brand,
  getInitials,
} from "./components.js";
export function layout(d, page, body) {
  const { user: u, notices } = d;
  const count = notices.filter((n) => !n.read).length;
  const links = [
    ["home", "layout-dashboard", "Overview"],
    ["projects", "folders", u.role === "faculty" ? "Assignments" : "Projects"],
    [
      "reviews",
      "clipboard-check",
      u.role === "student" ? "Feedback" : "Reviews",
    ],
    ["notifications", "bell", "Notifications"],
  ];
  if (u.role === "admin")
    links.push(
      ["people", "users", "Directory"],
      ["settings", "sliders-horizontal", "Settings"],
    );
  return `<aside>${brand}<small>WORKSPACE</small><nav>${links.map(([hash, i, label]) => `<a href="#${hash}" class="${page === hash ? "active" : ""}">${icon(i)}${label}${hash === "notifications" && count ? `<b>${count}</b>` : ""}</a>`).join("")}</nav><div class="profile"><b class="avatar">${getInitials(u.name)}</b><div>${esc(u.name)}<div class="role">${u.role}</div></div>${btn("", "logout", "ghost", "log-out").replace("<button", '<button aria-label="Sign out"')}</div></aside><main class="workspace"><header>${btn("Menu", "menu", "ghost mobile", "menu")}<span class="role">${u.role} workspace</span><div class="spacer"></div>${icon("calendar-days")}${formatDate(Date.now())} UTC <a href="#notifications" aria-label="Notifications">${icon("bell")}</a></header><div class="content">${body}</div></main>`;
}
export const heading = (title, subtitle, action = "") =>
  `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
export const projectLink = (p) =>
  `<a class="project" href="#project/${p.id}"><b class="tile t${p.id % 4}">${icon(["layers", "cpu", "blocks", "book-open"][p.id % 4])}</b><div><strong>${esc(p.title)}</strong><small>${esc(p.category)} · ${p.number ? "v" + p.number : "No submission"}</small></div></a>`;
export function listing(list, page = 0) {
  return `<div class="table">${list.length ? `<div class="record legend"><span>Project</span><span>Status</span><span>Next deadline</span></div>` : empty("No matching projects.")}${list
    .slice(page * 6, page * 6 + 6)
    .map(
      (p) =>
        `<div class="record">${projectLink(p)}${badge(p)}<span class="${p.overdue ? "late" : ""}">${formatDate(p.next)}${p.overdue ? "<small>Overdue</small>" : ""}</span></div>`,
    )
    .join(
      "",
    )}${list.length > 6 ? `<footer>${page ? btn("Previous", "prev", "light") : ""} ${page + 1} / ${Math.ceil(list.length / 6)} ${list.length > (page + 1) * 6 ? btn("Next", "next", "light") : ""}</footer>` : ""}</div>`;
}
export function dashboard(d, page) {
  const { projects: ps, user: u } = d;
  const isStudent = u.role === "student";
  const add = isStudent ? btn("New project", "new", "", "plus") : "";
  if (page === "projects")
    return (
      heading(
        u.role === "faculty" ? "Assigned projects" : "Projects",
        "Search by project, lead, category or guide.",
        add,
      ) +
      `<section><div class="filters"><input id="search" aria-label="Search" placeholder="Search projects"><select id="status" aria-label="Status">${["All statuses", "Draft", "Pending", "Revision", "Approved", "Rejected", "Reviewed", "Overdue"].map((s) => `<option>${s}</option>`).join("")}</select><select id="sort" aria-label="Sort"><option>Newest</option><option>Deadline</option><option>Title</option></select></div><div id="results">${listing(ps)}</div></section>`
    );
  const pending = ps.filter((p) => p.status === "Pending");
  const done = ps.filter((p) => p.status === "Approved");
  const next = ps
    .filter((p) => p.next)
    .sort((a, b) => a.next.localeCompare(b.next));
  const title = {
    admin: "Institution overview",
    faculty: "Review overview",
    student: "Welcome, " + esc(u.name.split(" ")[0]),
  }[u.role];
  const stats = [
    ["All projects", ps.length, "folders"],
    ["In review", pending.length, "clock-3"],
    [
      isStudent ? "Revisions" : "Overdue reviews",
      isStudent
        ? ps.filter((p) => p.status === "Revision").length
        : pending.filter((p) => p.overdue).length,
      "file-pen-line",
    ],
    ["Approved", done.length, "circle-check"],
  ];
  const grades = ps
    .flatMap((p) => p.reviews.slice(0, 1))
    .filter((r) => r.maximum && r.total != null);
  const performance = grades.length
    ? `<p>Average latest score · <strong>${Math.round((grades.reduce((n, r) => n + r.total / r.maximum, 0) * 100) / grades.length)}%</strong></p>`
    : "";
  const workload =
    u.role === "admin"
      ? panel(
          "Review workload",
          d.users
            .filter((x) => x.role === "faculty")
            .map(
              (x) =>
                `<p>${esc(x.name)} · ${pending.filter((p) => p.guide === x.id).length} pending</p>`,
            )
            .join("") +
            `<p>Unassigned · ${ps.filter((p) => !p.guide).length}</p>`,
        )
      : "";
  return (
    heading(
      title,
      {
        student: "Track your projects and upcoming deadlines.",
        faculty: "Review submissions and respond to extension requests.",
        admin: "Monitor submissions and faculty assignments.",
      }[u.role],
      add,
    ) +
    `<div class="stats">${stats.map(([label, n, i]) => `<section>${icon(i)}<div>${label}<strong>${n}</strong></div></section>`).join("")}</div>
<div class="columns"><div>${panel('Recent projects <a href="#projects">View all →</a>', listing(ps.slice(0, 5)))}${workload}</div><div>
${panel(
  "Next deadlines",
  next
    .slice(0, 4)
    .map(
      (p) =>
        `<a class="due" href="#project/${p.id}"><b class="date">${formatDate(p.next).slice(0, 3)}<strong>${+dayPart(p.next)}</strong></b><div>${esc(p.title)}<small class="${p.overdue ? "late" : ""}">${p.status === "Pending" ? "Faculty review" : "Submission"}${p.overdue ? " · Overdue" : ""}</small></div></a>`,
    )
    .join("") || empty("No upcoming deadlines."),
)}
${panel("Approval progress", `<div class="progress"><strong>${ps.length ? Math.round((100 * done.length) / ps.length) : 0}%</strong> ${done.length} of ${ps.length} projects</div><progress value="${done.length}" max="${ps.length || 1}"></progress>${performance}`)}</div></div>`
  );
}
const dayPart = (s) => s.slice(8, 10);
export function feed(d, page) {
  if (page === "notifications")
    return (
      heading(
        "Notifications",
        "Recent project activity and reminders.",
        btn("Mark all read", "read", "light"),
      ) +
      panel(
        "Inbox",
        d.notices
          .map(
            (n) =>
              `<a class="entry ${n.read ? "" : "unread"}" href="#project/${n.project}"><strong>${esc(d.projects.find((p) => p.id === n.project).title)}</strong> · ${esc(n.message)}<small>${esc(n.name || "Due")} · ${formatDate(n.created)}</small></a>`,
          )
          .join("") || empty("No updates yet."),
      )
    );
  const pending = d.projects.filter(
    (p) => p.status === "Pending" || p.extension,
  );
  return (
    heading(
      d.user.role === "student" ? "Feedback" : "Reviews",
      "Open a project to view the complete rubric and version history.",
    ) +
    panel(
      "Awaiting review or extension decision",
      listing(pending.slice(0, 6)) +
        (pending.length > 6 ? '<a href="#projects">All projects →</a>' : ""),
    ) +
    panel(
      "Review history",
      d.projects
        .flatMap((p) => p.reviews.map((r) => ({ ...r, p })))
        .sort((a, b) => b.id - a.id)
        .map(
          (r) =>
            `<a class="entry" href="#project/${r.p.id}"><strong>${esc(r.p.title)} · v${r.number}</strong> · ${esc(r.decision)} · ${r.total ?? "—"}/${r.maximum}<p>${esc(r.feedback)}</p><small>${esc(r.name)} · ${formatDate(r.created)}</small></a>`,
        )
        .join("") || empty("No evaluations yet."),
    )
  );
}
