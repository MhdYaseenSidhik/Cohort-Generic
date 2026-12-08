import { useEffect, useState } from "react";

export type ThemeMode = "system" | "light" | "dark";
const KEY = "inv-theme";

export function readMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function osPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyMode(m: ThemeMode): void {
  const el = document.documentElement;
  if (m === "system") el.removeAttribute("data-theme");
  else el.setAttribute("data-theme", m);
  try {
    if (m === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, m);
  } catch {
    /* storage unavailable: the choice lasts for this page view only */
  }
  window.dispatchEvent(new Event("themechange"));
}

/** Re-renders when the theme changes (toggle or system) so charts re-read the tokens. */
export function useThemeVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((n) => n + 1);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener("themechange", bump);
    mq.addEventListener("change", bump);
    return () => {
      window.removeEventListener("themechange", bump);
      mq.removeEventListener("change", bump);
    };
  }, []);
  return v;
}

/** Read a design token at runtime so chart options follow the theme. */
export function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
