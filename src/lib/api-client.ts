export type APIResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export async function readAPIResponse<T = unknown>(response: Response): Promise<APIResult<T>> {
  if (!response.ok) {
    const fallback = response.status === 429
      ? "The AI provider temporarily rejected the request."
      : response.status === 504
        ? "Your request timed out. Please try again."
        : "Unable to connect to the AI provider. Please try again.";
    try {
      const contentType = response.headers.get("content-type") || "";
      const text = await response.text();
      if (!text.trim()) return { ok: false, error: fallback };
      if (contentType.includes("application/json")) {
        try {
          const data = JSON.parse(text) as { error?: string };
          return { ok: false, error: data.error || fallback };
        } catch {
          return { ok: false, error: fallback };
        }
      }
      return { ok: false, error: text.trim().startsWith("<") ? fallback : text.trim().slice(0, 240) };
    } catch {
      return { ok: false, error: fallback };
    }
  }

  try {
    const contentType = response.headers.get("content-type") || "";
    const text = await response.text();
    if (!text.trim()) return { ok: false, error: "The AI returned no answer. Try a clearer question or a different file." };
    if (contentType.includes("json") || /^[\s]*[\[{]/.test(text)) {
      try {
        return { ok: true, data: JSON.parse(text) as T };
      } catch {
        return { ok: false, error: "Unable to connect to the AI provider. Please try again." };
      }
    }
    return { ok: true, data: { answer: text } as T };
  } catch {
    return { ok: false, error: "Unable to connect to the AI provider. Please try again." };
  }
}
