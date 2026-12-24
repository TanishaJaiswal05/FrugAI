export type LeadSubmitResult =
  | { ok: true; emailSent: boolean }
  | { ok: false; message: string };

/** POST JSON with a 15 s timeout; server error messages come back as { ok: false }. */
export async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        typeof (body as { message?: unknown }).message === "string"
          ? (body as { message: string }).message
          : "Something went wrong. Please try again in a moment.";
      return { ok: false, message } as unknown as T;
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Browser-side helper shared by the Meterline, save-report and price-drop forms. */
export async function submitLead(payload: unknown): Promise<LeadSubmitResult> {
  try {
    const result = await postJson<
      { ok?: boolean; emailSent?: boolean; message?: string }
    >("/api/leads", payload);
    if (result && result.ok === true) {
      return { ok: true, emailSent: Boolean(result.emailSent) };
    }
    return {
      ok: false,
      message:
        result?.message ?? "Something went wrong. Please try again in a moment.",
    };
  } catch {
    return {
      ok: false,
      message:
        "We couldn't reach the server. Check your connection and try again.",
    };
  }
}
