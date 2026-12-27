// Предварительный контракт: docs/auth-api-draft.md ещё согласуется.
export class ApiError extends Error {
  constructor(public readonly status: number, public readonly data: unknown) { super("API error"); }
}

export interface User { id: number; name: string; email: string }
export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function request(path: string, options: RequestInit = {}, expected = 200): Promise<unknown> {
  const response = await fetch(path, { ...options, credentials: "same-origin", cache: "no-store" });
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  if (response.status !== expected) throw new Error("Unexpected success status");
  return data;
}

function parseUser(value: unknown): User {
  if (!record(value) || !record(value.user) || !Number.isSafeInteger(value.user.id) || typeof value.user.name !== "string" || !value.user.name || typeof value.user.email !== "string" || !value.user.email) throw new Error("Invalid user response");
  return { id: value.user.id as number, name: value.user.name, email: value.user.email };
}

async function csrf(): Promise<string> {
  const result = await request("/api/auth/csrf");
  if (!record(result) || typeof result.csrfToken !== "string" || !result.csrfToken) throw new Error("Invalid CSRF response");
  return result.csrfToken;
}

export async function currentUser(): Promise<User | null> {
  try { return parseUser(await request("/api/auth/me")); }
  catch (error) { if (error instanceof ApiError && error.status === 401) return null; throw error; }
}

export async function authenticate(mode: "login" | "register", payload: { email: string; password: string; name?: string }): Promise<User> {
  const token = await csrf();
  return parseUser(await request(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": token }, body: JSON.stringify(payload) }, mode === "register" ? 201 : 200));
}

export async function signOut(): Promise<void> {
  const token = await csrf();
  await request("/api/auth/logout", { method: "POST", headers: { "X-CSRF-Token": token } }, 204);
}
