export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const icon = (name) => `<i data-lucide="${name}"></i>`;
export const brand =
  '<div class="brand"><img src="mark.svg" alt="">ProjectHub <small>2.0</small></div>';
export function formatDate(str) {
  if (!str) return "—";
  return new Date(str).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
export const day = (s) => s?.slice(0, 10) || "";
export function getInitials(name) {
  return esc(
    (name || "?")
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2),
  );
}
export const badge = (p) =>
  `<span class="pill ${p.status}">${p.status === "Revision" ? "Revision requested" : p.status === "Pending" ? "In review" : p.status}</span>`;
export const field = (label, name, type = "text", value = "", extra = "") =>
  `<label>${label}${type === "textarea" ? `<textarea name="${name}" required ${extra}>${esc(value)}</textarea>` : `<input name="${name}" type="${type}" value="${esc(value)}" required ${extra}>`}</label>`;
export const select = (label, name, items, value) =>
  `<label>${label}<select required name="${name}">${items.map((i) => `<option value="${i.id}" ${value === i.id ? "selected" : ""}>${esc(i.name)}</option>`).join("")}</select></label>`;
export const btn = (label, action, style = "", symbol = "") =>
  `<button type="button" class="${style}" data-action="${action}">${symbol ? icon(symbol) : ""}${label}</button>`;
export const form = (path, content, submit) =>
  `<form data-path="${path}">${content}<div role="alert"></div><button>${submit}</button></form>`;
export const empty = (text) => `<p class="empty">${text}</p>`;
export const panel = (title, body) =>
  `<section><h2>${title}</h2>${body}</section>`;
export const personFields = (d) =>
  field("Full name", "name") +
  field("Email", "email", "email") +
  select("Department", "department", d.departments) +
  '<label>Enrollment ID (optional)<input name="enrollment"></label>' +
  field(
    "Password",
    "password",
    "password",
    "",
    'minlength="10" placeholder="At least 10 characters"',
  );
export function auth(d, signup) {
  return `<div class="auth"><article>${brand}<div><small>ACADEMIC WORKSPACE</small><h1>From proposal<br>to final review.</h1><p>Keep your team, submissions and faculty feedback in one place.</p></div><img class="campus" src="campus.svg" alt=""></article><main><div><h1>${signup ? "Student registration" : "Welcome back"}</h1><p>${signup ? "Create your ProjectHub account." : "Sign in to your academic workspace."}</p>${form(signup ? "auth/register" : "auth/login", signup ? personFields(d) : field("Email address", "email", "email", "", 'autocomplete="username" placeholder="you@university.edu"') + field("Password", "password", "password", "", 'autocomplete="current-password"'), signup ? "Create account" : "Sign in →")}<footer>${signup ? "Already registered?" : "New student?"} <a href="#${signup ? "login" : "register"}">${signup ? "Sign in" : "Create an account"}</a></footer></div></main></div>`;
}

