"use client";
import { useEffect } from "react";

export default function ClickFx() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function onDown(e: PointerEvent) {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("button, a[href], [role='tab'], summary");
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;

      el.classList.remove("click-pop");
      void el.offsetWidth;
      el.classList.add("click-pop");
      el.addEventListener("animationend", (ev) => { if (ev.target === el) el.classList.remove("click-pop"); }, { once: false });

      const r = document.createElement("span");
      r.className = "click-ripple";
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      r.addEventListener("animationend", () => r.remove(), { once: true });
    }

    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  return null;
}
