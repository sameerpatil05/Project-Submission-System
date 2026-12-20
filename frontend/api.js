const API_BASE = "/api";
export async function request(endpoint, body) {
  const isFormData = body instanceof FormData;
  const headers = { "X-ProjectHub": "1" };
  if (!isFormData) headers["Content-Type"] = "application/json";
  const opts = { method: body ? "POST" : "GET", headers };
  if (body) opts.body = isFormData ? body : JSON.stringify(body);
  const res = await fetch(`${API_BASE}/${endpoint}`, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}
