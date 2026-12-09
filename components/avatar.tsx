"use client";

import { useState } from "react";
import Image from "next/image";
import { initialsFor } from "@/lib/format";

interface AvatarProps {
  name: string;
  initials?: string;
  color?: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
}

/** Rendered width per size (see .avatar-* in globals.css; lg grows to 76px on the podium). */
const IMAGE_SIZES: Record<NonNullable<AvatarProps["size"]>, string> = { sm: "36px", md: "46px", lg: "76px", xl: "92px" };

/** A photo when there is one that loads; otherwise initials (GroupMe keeps links to deleted photos). */
export function Avatar({ name, initials, color = "violet", src, size = "md" }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const fallback = initials ?? initialsFor(name);
  const photo = src && src !== failedSrc ? src : null;
  return (
    <span className={`avatar avatar-${size} avatar-${color}`} role="img" aria-label={name}>
      {photo ? <Image src={photo} alt="" fill sizes={IMAGE_SIZES[size]} onError={() => setFailedSrc(photo)} /> : <span aria-hidden="true">{fallback}</span>}
    </span>
  );
}
