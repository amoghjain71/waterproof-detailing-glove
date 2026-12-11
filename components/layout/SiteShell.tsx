"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HashScroll } from "@/components/layout/HashScroll";
import { SkipLink } from "@/components/layout/SkipLink";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isBooth = pathname === "/booth" || pathname?.startsWith("/booth/");

  if (isBooth) {
    return (
      <main
        id="main"
        className="h-screen w-screen overflow-hidden bg-band text-on-band"
        tabIndex={-1}
      >
        {children}
      </main>
    );
  }

  return (
    <div className="relative flex min-h-full w-full min-w-0 flex-1 flex-col">
      <SkipLink />
      <HashScroll />
      <Header />
      <main
        id="main"
        className="relative z-10 flex w-full min-w-0 flex-1 flex-col overflow-x-clip pt-header"
        tabIndex={-1}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
