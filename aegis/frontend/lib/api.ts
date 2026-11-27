export const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const WS_URL = API.replace(/^http/, "ws") + "/ws";

export async function api<T = any>(path: string, init?: RequestInit & { json?: any }): Promise<T> {
  const opts: RequestInit = { ...init };
  if (init?.json !== undefined) {
    opts.method = opts.method || "POST";
    opts.headers = { "Content-Type": "application/json", ...(init.headers || {}) };
    opts.body = JSON.stringify(init.json);
  }
  const r = await fetch(API + path, { cache: "no-store", ...opts });
  if (!r.ok) {
    let msg = r.statusText;
    try {
      const j = await r.json();
      msg = j.detail || msg;
    } catch {}
    throw new Error(msg);
  }
  return r.json();
}

export const post = <T = any>(path: string, json: any = {}) => api<T>(path, { method: "POST", json });
