export type RevealOrigin = {
  x: number;
  y: number;
};

const REVEAL_DURATION_MS = 450;
const REVEAL_EASING = "cubic-bezier(0.2, 0, 0, 1)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function withCircularReveal(
  origin: RevealOrigin,
  update: () => void,
): void {
  if (
    typeof document.startViewTransition !== "function" ||
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  ) {
    update();
    return;
  }

  const vt = document.startViewTransition(update);

  void vt.ready
    .then(() => {
      const maxX = Math.max(origin.x, window.innerWidth - origin.x);
      const maxY = Math.max(origin.y, window.innerHeight - origin.y);
      const radius = Math.hypot(maxX, maxY);

      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${origin.x}px ${origin.y}px)`,
            `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
          ],
        },
        {
          duration: REVEAL_DURATION_MS,
          easing: REVEAL_EASING,
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      // Si otra transición reemplaza a esta antes de arrancar, el DOM ya quedó actualizado.
    });
}
