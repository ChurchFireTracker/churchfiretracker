"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function PageChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    if (first.current) {
      first.current = false;
      return;
    }
    main.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div key={pathname} className="page-transition">
      {children}
    </div>
  );
}
