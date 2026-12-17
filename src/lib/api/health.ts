// Pide GET /health al backend y devuelve `true` si respondió 2xx, o `false` ante cualquier fallo.
export async function checkHealth(): Promise<boolean> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!baseUrl) {
    return false;
  }

  try {
    const response = await fetch(`${baseUrl}/health`);
    return response.ok;
  } catch {
    return false;
  }
}
