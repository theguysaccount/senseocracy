// Native bridge for the Capacitor iOS / Android shells.
//
// Deliberately has ZERO imports from `@capacitor/*`: it talks to the global bridge that the native
// runtime injects (`window.Capacitor`), so the web bundle compiles and runs before any Capacitor
// package is installed, and adds nothing to the browser bundle. Every call degrades to a web
// API (Web Share, Clipboard, Vibration) and never throws.
//
// Native plugins this file will use once installed in the shell (no code change needed here):
//   @capacitor/haptics  -> "Haptics"
//   @capacitor/share    -> "Share"
//   @capacitor/status-bar -> "StatusBar"

/** Canonical public web origin, used for share links and legal pages when running inside the
 *  native shell (where `window.location.origin` is `capacitor://localhost` / `https://localhost`). */
const PUBLIC_WEB_ORIGIN: string =
  (import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined)?.replace(/\/+$/, "") ||
  "https://senseocracy.cuelayer.workers.dev";

type PluginMethod = (options?: Record<string, unknown>) => Promise<unknown>;

interface CapacitorBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
  Plugins?: Record<string, Record<string, PluginMethod | undefined> | undefined>;
  nativePromise?: (
    pluginName: string,
    methodName: string,
    options?: Record<string, unknown>
  ) => Promise<unknown>;
}

function bridge(): CapacitorBridge | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor ?? null;
}

export function isNative(): boolean {
  try {
    return Boolean(bridge()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function nativePlatform(): "ios" | "android" | "web" {
  if (!isNative()) return "web";
  const p = bridge()?.getPlatform?.();
  return p === "ios" || p === "android" ? p : "web";
}

/** Invoke a native plugin method through the global bridge. Rejects if unavailable. */
async function callNative(
  pluginName: string,
  methodName: string,
  options?: Record<string, unknown>
): Promise<unknown> {
  const cap = bridge();
  if (!cap || !isNative()) throw new Error("not-native");
  if (cap.isPluginAvailable && !cap.isPluginAvailable(pluginName)) {
    throw new Error(`plugin-unavailable:${pluginName}`);
  }
  const method = cap.Plugins?.[pluginName]?.[methodName];
  if (typeof method === "function") {
    return method.call(cap.Plugins![pluginName], options ?? {});
  }
  if (typeof cap.nativePromise === "function") {
    return cap.nativePromise(pluginName, methodName, options ?? {});
  }
  throw new Error(`plugin-unavailable:${pluginName}`);
}

// ---------------------------------------------------------------------------
// Public URLs
// ---------------------------------------------------------------------------

/** Origin to put in links people will open outside the app. */
export function publicOrigin(): string {
  if (isNative() || typeof window === "undefined") return PUBLIC_WEB_ORIGIN;
  return window.location.origin;
}

/** Absolute URL for a site path (e.g. "/privacy") that works on web and inside the native shell. */
export function publicUrl(path: string): string {
  return `${publicOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Host label for share-card imprints (never "localhost" inside the native shell). */
export function publicHost(): string {
  try {
    return new URL(publicOrigin()).host;
  } catch {
    return "senseocracy.cuelayer.workers.dev";
  }
}

// ---------------------------------------------------------------------------
// Haptics
// ---------------------------------------------------------------------------

export type HapticKind =
  | "selection" // light tick: tab switch, tap-zone, chip
  | "light" // drag crossed the commit threshold
  | "medium" // pass / undo
  | "heavy" // draft
  | "success" // ballot complete, report sent, data cleared
  | "warning"; // destructive confirm

const VIBRATE_PATTERN: Record<HapticKind, number | number[]> = {
  selection: 6,
  light: 8,
  medium: 12,
  heavy: 18,
  success: [12, 60, 18],
  warning: [18, 50, 18],
};

/** Fire-and-forget haptic. Native Taptic/Vibrator via @capacitor/haptics, else `navigator.vibrate`. */
export function haptic(kind: HapticKind = "light"): void {
  if (isNative()) {
    const call =
      kind === "selection"
        ? callNative("Haptics", "impact", { style: "LIGHT" })
        : kind === "success"
          ? callNative("Haptics", "notification", { type: "SUCCESS" })
          : kind === "warning"
            ? callNative("Haptics", "notification", { type: "WARNING" })
            : callNative("Haptics", "impact", { style: kind.toUpperCase() });
    call.catch(() => webVibrate(kind));
    return;
  }
  webVibrate(kind);
}

function webVibrate(kind: HapticKind): void {
  try {
    navigator.vibrate?.(VIBRATE_PATTERN[kind]);
  } catch {
    // Vibration API unsupported (e.g. iOS Safari) — silent no-op.
  }
}

// ---------------------------------------------------------------------------
// Share sheet
// ---------------------------------------------------------------------------

export interface SharePayload {
  title?: string;
  text?: string;
  url?: string;
  /** Android chooser title. */
  dialogTitle?: string;
  /** Optional files (e.g. the ballot PNG). Used only where the Web Share API can send files. */
  files?: File[];
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "unavailable";

function isCancel(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name || "";
  const message = (err as { message?: string } | null)?.message || String(err ?? "");
  return name === "AbortError" || /cancel/i.test(message);
}

/** True when this device can hand image files to the system share sheet from the web layer. */
export function canShareFiles(files?: File[]): boolean {
  try {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
    if (typeof navigator.canShare !== "function") return false;
    const probe = files ?? [new File([new Uint8Array(1)], "probe.png", { type: "image/png" })];
    return navigator.canShare({ files: probe });
  } catch {
    return false;
  }
}

/** True when a real system share sheet (native or Web Share) is available. */
export function hasShareSheet(): boolean {
  if (isNative()) return true;
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for insecure contexts / older WebViews.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Open the real iOS / Android share sheet.
 * Order: Web Share with files (when files are passed and supported) -> @capacitor/share ->
 * Web Share -> clipboard copy. Resolves with what actually happened; never throws.
 */
export async function shareContent(payload: SharePayload): Promise<ShareOutcome> {
  const { title, text, url, dialogTitle, files } = payload;

  if (files && files.length > 0 && canShareFiles(files)) {
    try {
      await navigator.share({ title, text, url, files });
      return "shared";
    } catch (err) {
      if (isCancel(err)) return "cancelled";
    }
  }

  if (isNative()) {
    try {
      await callNative("Share", "share", {
        ...(title ? { title } : {}),
        ...(text ? { text } : {}),
        ...(url ? { url } : {}),
        ...(dialogTitle ? { dialogTitle } : {}),
      });
      return "shared";
    } catch (err) {
      if (isCancel(err)) return "cancelled";
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (err) {
      if (isCancel(err)) return "cancelled";
    }
  }

  const clip = [text, url].filter(Boolean).join(" ").trim();
  if (clip && (await copyText(clip))) return "copied";
  return "unavailable";
}

/** Turn a rendered canvas into a shareable PNG file (null if the canvas is tainted/unsupported). */
export function canvasToPngFile(canvas: HTMLCanvasElement, filename: string): Promise<File | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => {
        resolve(blob ? new File([blob], filename, { type: "image/png" }) : null);
      }, "image/png");
    } catch {
      resolve(null);
    }
  });
}

// ---------------------------------------------------------------------------
// Status bar + shell bootstrap
// ---------------------------------------------------------------------------

/** "light" = light bar background with dark icons; "dark" = dark background with light icons. */
export function setStatusBar(theme: "light" | "dark", backgroundColor?: string): void {
  if (!isNative()) return;
  // Capacitor's Style enum is named for the *content it sits on*: "LIGHT" = dark text.
  callNative("StatusBar", "setStyle", { style: theme === "light" ? "LIGHT" : "DARK" }).catch(
    () => {}
  );
  if (nativePlatform() === "android") {
    callNative("StatusBar", "setBackgroundColor", {
      color: backgroundColor || (theme === "light" ? "#FFFFFF" : "#0B1F3A"),
    }).catch(() => {});
  }
}

/** Call once at startup. Tags <html> for native-only CSS and styles the status bar. No-op on web. */
export function initNativeShell(): void {
  if (!isNative()) return;
  const root = document.documentElement;
  root.classList.add("is-native");
  root.dataset.platform = nativePlatform();
  setStatusBar("light", "#FFFFFF");
}
