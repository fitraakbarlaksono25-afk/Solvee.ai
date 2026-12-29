export async function readJsonSafe<T = unknown>(
  res: Response,
  fallbackMessage = 'Respons server tidak valid.',
): Promise<T> {
  const rawText = await res.text();
  if (!rawText) {
    if (!res.ok) {
      throw new Error(`${fallbackMessage} (HTTP ${res.status})`);
    }
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const trimmed = rawText.trim();
    const isHtml = /^<!doctype html|^<html/i.test(trimmed);
    const snippet = isHtml
      ? fallbackMessage
      : trimmed.slice(0, 140) || fallbackMessage;
    throw new Error(
      res.ok ? snippet : `${fallbackMessage} (HTTP ${res.status})`,
    );
  }
}
