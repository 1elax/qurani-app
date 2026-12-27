import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

/* One door for the icon set: Hugeicons, stroke-rounded. The site draws no
   rules of its own, so the icons carry the line-work — thin, round-capped,
   and always the same optical weight. */
export function Icon({
  icon,
  size = 20,
  strokeWidth = 1.6,
  className,
  label,
}: {
  icon: IconSvgElement;
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: string;
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}

export type { IconSvgElement };
