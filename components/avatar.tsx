import Image from "next/image";
import { initialsFor } from "@/lib/format";

interface AvatarProps {
  name: string;
  initials?: string;
  color?: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
}

export function Avatar({ name, initials, color = "violet", src, size = "md" }: AvatarProps) {
  const fallback = initials ?? initialsFor(name);
  return (
    <span className={`avatar avatar-${size} avatar-${color}`} role="img" aria-label={name}>
      {src ? <Image src={src} alt="" fill sizes="96px" /> : <span aria-hidden="true">{fallback}</span>}
    </span>
  );
}
