"use client";

import * as React from "react";
import { isDark, THEME_KEY, THEME_MODES, type ThemeMode } from "@/lib/theme";

function readMode(): ThemeMode {
  try {
    const m = localStorage.getItem(THEME_KEY);
    return m === "night" || m === "light" || m === "dark" ? m : "device";
  } catch {
    return "device";
  }
}

function apply(mode: ThemeMode) {
  const dark = isDark(mode, window.matchMedia("(prefers-color-scheme: dark)").matches, new Date().getHours());
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f141b" : "#002957");
}

const listeners = new Set<() => void>();

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* private mode: applies for this visit only */
  }
  apply(mode);
  listeners.forEach((l) => l());
}

export function useThemeMode(): ThemeMode {
  const [mode, setMode] = React.useState<ThemeMode>("device");
  React.useEffect(() => {
    const sync = () => setMode(readMode());
    sync();
    listeners.add(sync);
    return () => { listeners.delete(sync); };
  }, []);
  return mode;
}

/** Keeps the theme right: device setting changes, the 6 PM / 6 AM switch, other tabs. */
export function ThemeController() {
  React.useEffect(() => {
    const run = () => apply(readMode());
    run();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", run);
    const timer = window.setInterval(run, 60_000);
    const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) run(); };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", run);
    return () => { mq.removeEventListener("change", run); window.clearInterval(timer); window.removeEventListener("storage", onStorage); document.removeEventListener("visibilitychange", run); };
  }, []);
  return null;
}

/** Appearance picker for menus and profile pages. */
export function ThemePicker({ className }: { className?: string }) {
  const mode = useThemeMode();
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-[12px] font-medium text-muted-foreground">Appearance</legend>
      <div className="grid grid-cols-2 gap-1">
        {THEME_MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            onClick={() => setThemeMode(m.value)}
            className={`rounded-md border px-2 py-1.5 text-left text-[12px] leading-4 transition ${mode === m.value ? "border-brand bg-brand-soft font-medium text-foreground" : "text-muted-foreground hover:bg-subtle"}`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
