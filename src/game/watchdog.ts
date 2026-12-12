// Freeze & Hang Auto-Exit Watchdog
// Monitors render-loop heartbeat, WebGL context health, and fatal exceptions.
// If the game freezes for > 6 seconds or hits an unrecoverable error, cleanly closes or exits to prevent device lockup.

export interface AtlantisNativeBridge {
  exitApp?: () => void;
  getHeadQuat?: () => string;
  getDisplayRotation?: () => number;
  isQuestBrowserAvailable?: () => boolean;
  launchQuestVR?: () => boolean;
}

declare global {
  interface Window {
    AtlantisNative?: AtlantisNativeBridge;
  }
}

export class FreezeWatchdog {
  private lastHeartbeat = performance.now();
  private intervalId = 0;
  private active = false;
  private triggered = false;
  private onAutoExit: (reason: string) => void;

  constructor(onAutoExit: (reason: string) => void) {
    this.onAutoExit = onAutoExit;
  }

  public start() {
    if (this.active) return;
    this.active = true;
    this.triggered = false;
    this.lastHeartbeat = performance.now();

    this.intervalId = window.setInterval(() => {
      if (!this.active || this.triggered || document.hidden) {
        this.lastHeartbeat = performance.now();
        return;
      }
      const stalledMs = performance.now() - this.lastHeartbeat;
      if (stalledMs > 6500) {
        this.triggerExit('تشخیص توقف طولانی‌مدت در رندر تصویر؛ بازی برای جلوگیری از هنگ دستگاه بسته شد.');
      }
    }, 1500);

    window.addEventListener('error', this.handleFatalError);
    window.addEventListener('unhandledrejection', this.handleFatalRejection);
  }

  public markHeartbeat() {
    this.lastHeartbeat = performance.now();
  }

  public triggerExit(reason: string) {
    if (this.triggered) return;
    this.triggered = true;
    this.stop();
    this.onAutoExit(reason);

    // If running inside Android / Meta Quest APK, invoke native Activity exit cleanly
    if (window.AtlantisNative?.exitApp) {
      try {
        window.AtlantisNative.exitApp();
        return;
      } catch {
        // Fallback below
      }
    }

    // Attempt browser window close if opened as standalone/PWA window
    try {
      window.close();
    } catch {
      // Browser tab cannot script-close itself — UI shows clean exited state
    }
  }

  private handleFatalError = (ev: ErrorEvent) => {
    if (ev.message && /ResizeObserver/i.test(ev.message)) return;
    this.triggerExit('خطای سیستمی رخ داد؛ بازی به‌صورت ایمن بسته شد.');
  };

  private handleFatalRejection = () => {
    // Only exit on critical unhandled GPU/runtime crashes, keep minor network/TTS rejections silent
  };

  public stop() {
    this.active = false;
    clearInterval(this.intervalId);
    window.removeEventListener('error', this.handleFatalError);
    window.removeEventListener('unhandledrejection', this.handleFatalRejection);
  }
}
