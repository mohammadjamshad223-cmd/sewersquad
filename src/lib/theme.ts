/**
 * Light / dark appearance. The choice is per device (localStorage): match the device's setting
 * (default), dark at night (6 PM–6 AM local time), or always light / always dark.
 */
export const THEME_KEY = "ss-theme";
export type ThemeMode = "device" | "night" | "light" | "dark";
export const THEME_MODES: { value: ThemeMode; label: string }[] = [
  { value: "device", label: "Match this device" },
  { value: "night", label: "Dark 6 PM – 6 AM" },
  { value: "light", label: "Always light" },
  { value: "dark", label: "Always dark" },
];
export const NIGHT_START = 18;
export const NIGHT_END = 6;

export function isDark(mode: ThemeMode, deviceDark: boolean, hour: number) {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  if (mode === "night") return hour >= NIGHT_START || hour < NIGHT_END;
  return deviceDark;
}

/** Runs in <head> before the page paints, so there is no light flash at night. */
export const THEME_BOOT_SCRIPT = `(function(){try{var m=localStorage.getItem("${THEME_KEY}")||"device";var h=new Date().getHours();var d=m==="dark"||(m==="night"&&(h>=${NIGHT_START}||h<${NIGHT_END}))||(m==="device"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark");}catch(e){}})();`;
