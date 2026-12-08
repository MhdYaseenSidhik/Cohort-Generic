import { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyMode, osPrefersDark, readMode, type ThemeMode } from "./theme";

/**
 * The first click from "System" must visibly change the page, so it goes to the explicit theme that differs
 * from what the system is showing now; the cycle then visits the other explicit theme and returns to System.
 */
export function nextMode(mode: ThemeMode, osDark: boolean): ThemeMode {
  if (mode === "system") return osDark ? "light" : "dark";
  const first: ThemeMode = osDark ? "light" : "dark";
  return mode === first ? (osDark ? "dark" : "light") : "system";
}
const LABEL: Record<ThemeMode, string> = { system: "System theme", light: "Light theme", dark: "Dark theme" };

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(readMode);
  const next = nextMode(mode, osPrefersDark());
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;
  return (
    <button
      type="button"
      className="btn icon-btn"
      aria-label={`${LABEL[mode]}. Switch to ${LABEL[next].toLowerCase()}`}
      title={LABEL[mode]}
      onClick={() => {
        applyMode(next);
        setMode(next);
      }}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden />
    </button>
  );
}
