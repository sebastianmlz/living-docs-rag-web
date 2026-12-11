// Ícono de FastAPI tomado de simple-icons (licencia CC0 1.0):
// https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/fastapi.svg

import { cn } from "@/lib/utils";

type FastApiLogoProps = {
  label: string;
  className?: string;
};

export function FastApiLogo({ label, className }: FastApiLogoProps) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      width={48}
      height={48}
      fill="currentColor"
      className={cn("block size-12 text-primary", className)}
    >
      <path d="M12 .0387C5.3729.0384.0003 5.3931 0 11.9988c-.001 6.6066 5.372 11.9628 12 11.9625 6.628.0003 12.001-5.3559 12-11.9625-.0003-6.6057-5.3729-11.9604-12-11.96m-.829 5.4153h7.55l-7.5805 5.3284h5.1828L5.279 18.5436q2.9466-6.5444 5.892-13.0896" />
    </svg>
  );
}
