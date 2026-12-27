import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "secondary" | "ghost" | "danger";
    /** "icon": a square button for a single glyph (e.g. +/−); give it an aria-label. */
    size?: "sm" | "md" | "icon";
    children: ReactNode;
}

export function Button({
                           variant = "primary",
                           size = "md",
                           className = "",
                           children,
                           ...props
                       }: ButtonProps) {
    const sizeClass =
        size === "sm" ? "px-3 py-1.5 text-xs" : size === "icon" ? "size-9 p-0 text-base" : "px-4 py-2.5 text-sm";

    const labelText = typeof children === "string" ? children.trim().toLowerCase() : "";
    const isAddAction =
        labelText.startsWith("new ") || labelText.startsWith("add ") || labelText.startsWith("create ");
    const isDeleteAction =
        variant === "danger" || labelText.includes("delete") || labelText.includes("remove");

    const variantClass = isDeleteAction
        ? "border border-rose-300 bg-rose-100 font-medium text-rose-800 hover:bg-rose-200 disabled:opacity-50"
        : isAddAction
            ? "border border-emerald-300 bg-emerald-50 font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            : variant === "secondary"
                ? "border border-line bg-white font-medium text-ink hover:bg-sand disabled:opacity-50"
                : variant === "ghost"
                    ? "bg-transparent font-medium text-ink hover:bg-sand disabled:opacity-50"
                    : "border border-brand bg-brand font-semibold text-white hover:bg-brand-dark disabled:opacity-50";

    return (
        <button
            {...props}
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl disabled:cursor-not-allowed transition-colors duration-150 ${sizeClass} ${variantClass} ${className}`}
        >
            {children}
        </button>
    );
}