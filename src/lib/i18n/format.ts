// Reemplaza cada `{clave}` del template por su valor en `vars`.
// Si la clave no está presente, conserva el marcador tal cual.
export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : match,
  );
}
