import { useState, type ReactNode } from "react";
import { safeImage } from "@/lib/image-url";

/** Identity stays readable when an optional or expired photo cannot load. */
export function IdentityAvatar({ name, photoUrl, className = "", fallback, fit = "cover", kind }: {
  kind?: "business" | "person";
  name: string;
  photoUrl?: string | null;
  className?: string;
  fallback?: ReactNode;
  fit?: "cover" | "contain";
}) {
  const src = safeImage(photoUrl?.trim());
  const [failed, setFailed] = useState<string>();
  return <span className={`identity-avatar ${className}`} data-identity={kind} aria-hidden="true">
    {src && failed !== src ? <img key={src} src={src} alt="" referrerPolicy="no-referrer"
      style={{ objectFit: fit }} onError={() => setFailed(src)} />
      : fallback ?? Array.from(name.trim())[0]?.toLocaleUpperCase() ?? "?"}
  </span>;
}
