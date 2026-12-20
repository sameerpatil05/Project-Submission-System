import { request } from "./api.js";
import { auth, btn, esc } from "./components.js";
import { layout, dashboard, listing, feed } from "./dashboard.js";
import {
  detail,
  createForm,
  reviewForm,
  adminPage,
  criterion,
  accountForm,
} from "./pages.js";
const $ = (s) => document.querySelector(s);
const app = $("#app"),
  modal = $("dialog");
let data,
  project,
  index = 0,
  timer,
  loadId = 0;
function notify(message) {
  const target = modal.open ? modal.querySelector("[role=alert]") : $("#toast");
  target.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => (target.textContent = ""), 4500);
}
function icons() {
  lucide.createIcons();
}
async function render() {
  const seq = ++loadId;
  modal.close();
  app.setAttribute("aria-busy", "true");
  try {
    const d = await request("state");
    if (seq !== loadId) return;
    data = d;
    let [page, id] = location.hash.slice(1).split("/");
    project = d.projects?.find((p) => p.id === Number(id));
    index = 0;
    if (!d.user) app.innerHTML = auth(d, page === "register");
    else {
      if (
        ![
          "projects",
          "reviews",
          "notifications",
          "project",
          ...(d.user.role === "admin" ? ["people", "settings"] : []),
        ].includes(page)
      )
        page = "home";
      const body =
        page === "project"
          ? detail(d, project)
          : ["people", "settings"].includes(page)
            ? adminPage(d, page)
            : ["reviews", "notifications"].includes(page)
              ? feed(d, page)
              : dashboard(d, page);
      app.innerHTML = layout(d, page === "project" ? "projects" : page, body);
    }
    icons();
    window.scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = `<section>${esc(e.message)} ${btn("Retry", "retry")}</section>`;
  } finally {
    app.removeAttribute("aria-busy");
  }
}
function dialog(title, html) {
  modal.innerHTML = `<h2>${title}${btn("Close", "close", "ghost")}</h2>${html}`;
  modal.showModal();
  icons();
}
function filter() {
  const q = $("#search").value.toLowerCase(),
    status = $("#status").value,
    sort = $("#sort").value;
  const matches = data.projects.filter(
    (p) =>
      [p.title, p.category, p.faculty, p.student]
        .join(" ")
        .toLowerCase()
        .includes(q) &&
      (status === "All statuses" ||
        status === p.status ||
        (status === "Overdue" && p.overdue)),
  );
  if (sort === "Deadline")
    matches.sort((a, b) => (a.next || "z").localeCompare(b.next || "z"));
  if (sort === "Title") matches.sort((a, b) => a.title.localeCompare(b.title));
  $("#results").innerHTML = listing(matches, index);
  icons();
}
document.addEventListener("input", (e) => {
  if (e.target.closest(".filters")) {
    index = 0;
    filter();
  }
});
document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-action]");
  if (!button) return;
  const [action, id] = button.dataset.action.split("/");
  switch (action) {
    case "retry":
      return render();
    case "menu":
      return $("aside").classList.toggle("show");
    case "close":
      return modal.close();
    case "new":
      return dialog("Register project", createForm());
    case "review":
      return dialog("Evaluate submission", reviewForm(project));
    case "account":
      return dialog("New account", accountForm(data));
    case "criterion":
      return $("#criteria").insertAdjacentHTML("beforeend", criterion());
    case "remove":
      return button.closest(".criterion").remove();
    case "next":
      index++;
      return filter();
    case "prev":
      index--;
      return filter();
  }
  const commands = {
    logout: ["auth/logout", {}],
    read: ["read", {}],
    access: ["admin/access", { id }],
    toggle: ["projects/" + project?.id + "/toggle", { task: id }],
  };
  if (
    action === "access" &&
    !confirm("Change account access and end active sessions?")
  )
    return;
  button.disabled = true;
  try {
    await request(...commands[action]);
    if (action === "logout") history.replaceState(null, "", "#login");
    await render();
    notify(action === "logout" ? "Signed out" : "Updated");
  } catch (e) {
    notify(e.message);
  } finally {
    button.disabled = false;
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target,
    path = form.dataset.path,
    fd = new FormData(form);
  let body = Object.fromEntries(fd);
  if (path.endsWith("/version")) body = fd;
  if (path.endsWith("/review")) {
    if (!confirm("Publish this final decision for this version?")) return;
    body.scores = project.versions[0].rubric.map((_, i) => ({
      points: body["points" + i],
      note: body["note" + i],
    }));
  }
  if (
    path.endsWith("/member") &&
    !confirm("Share all versions and feedback with this student?")
  )
    return;
  if (path === "admin/settings")
    body.rubric = fd
      .getAll("criterion")
      .map((name, i) => ({ name, max: fd.getAll("max")[i] }));
  const button = form.querySelector("button:not([type])"),
    label = button.textContent;
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    const result = await request(path, body);
    if (path === "projects" || path.startsWith("auth/"))
      history.replaceState(
        null,
        "",
        path === "projects" ? "#project/" + result.id : "#home",
      );
    await render();
    notify(path.startsWith("auth/") ? "Signed in" : "Saved successfully");
  } catch (e) {
    form.querySelector("[role=alert]").textContent = e.message;
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});
window.addEventListener("hashchange", render);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("aside")?.classList.remove("show");
});
document.addEventListener("click", (e) => {
  if (
    !e.target.closest('[data-action="menu"]') &&
    (!e.target.closest("aside") || e.target.closest("a"))
  )
    $("aside")?.classList.remove("show");
});
render();
