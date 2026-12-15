const API_BASE = "/api";
export async function api(action, options = {}) {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(action)}`, {
    method: options.method || "GET",
    credentials: "same-origin",
    headers: { ...(options.body ? { "content-type":"application/json" } : {}), ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}
export function showMessage(element, message, kind = "") {
  if (!element) return;
  element.textContent = message;
  element.className = "form-message" + (kind ? " " + kind : "");
}
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
