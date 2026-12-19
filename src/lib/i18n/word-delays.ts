const STEP_MS = 30;
const MAX_SPAN_MS = 500;

/** Calcula la demora en milisegundos de cada palabra para que toda la reescritura entre en el tope. */
export function wordDelays(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];

  const last = count - 1;
  const span = Math.min(last * STEP_MS, MAX_SPAN_MS);
  return Array.from({ length: count }, (_, index) => (index * span) / last);
}
