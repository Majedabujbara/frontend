import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "brand" | "success" | "warn" | "danger";

const toneClass: Record<BadgeTone, string> = {
  neutral: "bg-sand text-muted",
  brand: "bg-brand text-white",
  success: "bg-success-bg text-success-text",
  warn: "bg-warn-bg text-warn-text",
  danger: "bg-danger-bg text-danger-text",
};

/** Small pill label, e.g. an item's availability or a cart count. */
export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClass[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
