import type { paths } from "./schema";

type HealthResponse =
  paths["/health"]["get"]["responses"][200]["content"]["application/json"];

const VERSION_LENGTH = 7;

function extractVersion(data: unknown): HealthResponse["version"] | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return null;
  }

  const { version } = data as Partial<Record<keyof HealthResponse, unknown>>;
  if (typeof version !== "string") {
    return null;
  }

  const trimmed = version.trim();
  return trimmed.length > 0 ? trimmed.slice(0, VERSION_LENGTH) : null;
}

// Pide GET /health al backend y devuelve los primeros 7 caracteres de `version`,
// o `null` ante cualquier fallo de red, estado no 2xx o cuerpo inválido.
export async function fetchApiVersion(
  signal?: AbortSignal,
): Promise<string | null> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!baseUrl) {
    return null;
  }

  try {
    const response = await fetch(`${baseUrl}/health`, { signal });
    if (!response.ok) {
      return null;
    }

    const data: unknown = await response.json();
    return extractVersion(data);
  } catch {
    return null;
  }
}
