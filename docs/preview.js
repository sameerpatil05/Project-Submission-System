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
    const d = snapshot[role.value];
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
    readOnly();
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
function readOnly() {
  for (const item of app.querySelectorAll("form")) {
    if (item.dataset.path === "admin/settings") {
      item.querySelectorAll("input").forEach((i) => (i.disabled = true));
      item.querySelectorAll("button").forEach((b) => b.remove());
    } else if (item.closest("details"))
      item.dataset.path === "admin/rename"
        ? item
            .closest("details")
            .replaceWith(
              item.closest("details").querySelector("summary").textContent +
                " ",
            )
        : item.closest("details").remove();
    else if (/\/(version|assign)$/.test(item.dataset.path))
      item.closest("section").remove();
    else item.remove();
  }
  app.querySelectorAll("button[data-action]").forEach((b) => {
    if (!["next", "prev", "menu"].includes(b.dataset.action)) b.remove();
  });
  app
    .querySelectorAll('a[href^="/api/"]')
    .forEach((a) => a.replaceWith(a.textContent.replace("↓ ", "Document · ")));
}
const role = $("#role");
const snapshot = await fetch("./sample.json").then((r) => r.json());
role.onchange = () => {
  history.replaceState(null, "", "#home");
  render();
};
document.addEventListener("click", (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (action === "menu") $("aside").classList.toggle("show");
  else $("aside")?.classList.remove("show");
  if (action === "prev" || action === "next") {
    index += action === "next" ? 1 : -1;
    filter();
  }
  if (action === "retry") location.reload();
});
window.addEventListener("hashchange", render);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("aside")?.classList.remove("show");
});
render();
