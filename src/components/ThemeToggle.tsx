import { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyMode, readMode, type ThemeMode } from "./theme";

const NEXT: Record<ThemeMode, ThemeMode> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemeMode, string> = { system: "System theme", light: "Light theme", dark: "Dark theme" };

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(readMode);
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;
  return (
    <button
      type="button"
      className="btn icon-btn"
      aria-label={`${LABEL[mode]}. Switch to ${LABEL[NEXT[mode]].toLowerCase()}`}
      title={LABEL[mode]}
      onClick={() => {
        const n = NEXT[mode];
        applyMode(n);
        setMode(n);
      }}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden />
    </button>
  );
}
