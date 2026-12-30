"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function QueueRefresh({ interval }: { interval: number }) {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      if (document.hidden) return;
      if (document.activeElement?.closest("form")) {
        timer = setTimeout(refresh, interval);
        return;
      }
      router.refresh();
      timer = setTimeout(refresh, interval);
    }
    timer = setTimeout(refresh, interval);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, interval]);
  return null;
}
