let csrfToken = "";
export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type","application/json");
  if (["POST","PUT","PATCH","DELETE"].includes((options.method||"GET").toUpperCase()) && csrfToken) headers.set("X-CSRF-Token",csrfToken);
  const response = await fetch(path,{...options,headers,credentials:"same-origin"});
  const data = await response.json().catch(()=>({error:"Unexpected server response."}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  if (data.csrf) csrfToken = data.csrf;
  return data;
}
export async function currentUser() {
  const data = await apiRequest("/api/auth/me");
  return data.user || null;
}
export function showMessage(element,message,kind="") {
  if (!element) return;
  element.textContent=message;
  element.className="form-message"+(kind?" "+kind:"");
}