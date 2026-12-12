export class ApiError extends Error {
  constructor(code, status, data) {
    super(code);
    this.code = code;
    this.status = status;
    this.data = data;
  }
}
export const adminPin = {
  get: () => localStorage.getItem("crew_admin_pin") || "",
  set: (v) => localStorage.setItem("crew_admin_pin", v),
};
export async function api(path, { method = "GET", body, admin = false } = {}) {
  const r = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-crew": "1", ...(admin ? { "x-admin-pin": adminPin.get() } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await r.json();
  } catch {}
  if (!r.ok) throw new ApiError(data?.error || "http_" + r.status, r.status, data);
  return data;
}
export const adm = (path, opts = {}) => api("/admin" + path, { ...opts, admin: true });
