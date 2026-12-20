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
