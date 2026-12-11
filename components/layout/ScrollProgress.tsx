"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";

export function ScrollProgress() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const reduced = usePrefersReducedMotion();
  const isBooth = pathname === "/booth" || pathname?.startsWith("/booth/");

  useEffect(() => {
    if (isBooth) return;
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isBooth]);

  if (isBooth) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-overlay h-1 bg-brand"
      aria-hidden
    >
      <div
        className="h-full origin-left bg-brand"
        style={{
          transform: `scaleX(${progress})`,
          transition: reduced ? undefined : "transform 80ms linear",
        }}
      />
    </div>
  );
}
