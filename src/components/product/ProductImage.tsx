import { useState } from "react";

/**
 * An item's picture, or a themed placeholder when the URL is missing or fails
 * to load. Size it with `className` (e.g. "aspect-4/3 w-full" or "size-12").
 */
export function ProductImage({
  src,
  alt,
  className = "",
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const url = src?.trim();
  const showImage = url && url !== failedSrc;

  return (
    <div className={`overflow-hidden bg-sand ${className}`}>
      {showImage ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(url)}
          className="size-full object-cover"
        />
      ) : (
        <div role="img" aria-label={`${alt} (no picture)`} className="grid size-full place-items-center text-muted/60">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-1/3 max-h-16 max-w-16">
            <path d="M4 10h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6v-4Z" strokeLinejoin="round" />
            <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H16" strokeLinecap="round" />
            <path d="M8 3.5c-.6.8-.6 1.7 0 2.5M11 3.5c-.6.8-.6 1.7 0 2.5M14 3.5c-.6.8-.6 1.7 0 2.5" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
