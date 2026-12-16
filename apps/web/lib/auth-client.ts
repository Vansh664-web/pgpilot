"use client";

/** Ask the server to set the HttpOnly studio session cookie after a verified login. */
export async function syncStudioSession(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ access_token: accessToken }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Clear the server-side HttpOnly session cookie. */
export async function clearStudioSession(): Promise<void> {
  try {
    await fetch("/api/auth/session", { method: "DELETE" });
  } catch {
    // best effort
  }
}
