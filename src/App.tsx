import { useEffect, useRef, useState } from 'react';
import { Crosshair, Headset, Maximize2, Mic, MicOff, Minimize2, Power, RotateCcw } from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { MissionOverlay } from './components/MissionOverlay';
import { AtlantisEngine, loadSavedProgress, saveProgress } from './game/AtlantisEngine';
import { soundEngine } from './game/audio';
import { GameTelemetry, STAGE_SPECS, StageId } from './game/types';
import { voiceGuide } from './game/voiceGuide';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AtlantisEngine | null>(null);

  const [telemetry, setTelemetry] = useState<GameTelemetry>(() => {
    const saved = loadSavedProgress();
    return {
      stage: saved.highestStage,
      status: 'menu',
      objectiveText: 'آماده شروع مأموریت نجات آتلانتیس',
      subHintText: 'برای شروع روی ورود به مرحله کلیک کنید',
      progress: 0,
      timeLeft: STAGE_SPECS[saved.highestStage - 1].durationSec,
      waterLevel: 0,
      hullIntegrity: 100,
      score: saved.totalScore,
      errors: 0,
      completedStages: saved.completedStages,
      unlockedRewards: saved.unlockedRewards,
      archiveSafeRoute: saved.archiveSafeRoute,
      archiveCipherCode: saved.archiveCipherCode,
      xrSupported: false,
      xrActive: false,
      postureHint: '',
      enduranceIntensity: saved.enduranceIntensity,
    };
  });

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [desktopHand, setDesktopHand] = useState<'left' | 'right'>('right');
  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [autoExitReason, setAutoExitReason] = useState<string | null>(null);

  const enterFullscreenSafe = () => {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      docEl
        .requestFullscreen({ navigationUI: 'hide' })
        .then(() => {
          const orientation = screen.orientation as unknown as { lock?: (m: string) => Promise<void> };
          orientation?.lock?.('landscape').catch(() => {});
        })
        .catch(() => {});
    }
  };

  const handleToggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      enterFullscreenSafe();
    }
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new AtlantisEngine(
      el,
      (t) => setTelemetry(t),
      (lost) => setContextLost(lost),
      (reason) => setAutoExitReason(reason)
    );
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectStage = (stage: StageId) => {
    if (telemetry.xrSupported && !telemetry.xrActive) {
      void engineRef.current?.toggleVR();
    } else {
      enterFullscreenSafe();
    }
    setDockCollapsed(true);
    engineRef.current?.startStage(stage);
  };

  const handleToggleVR = () => {
    enterFullscreenSafe();
    void engineRef.current?.toggleVR();
  };

  const handleSelectDesktopHand = (hand: 'left' | 'right') => {
    setDesktopHand(hand);
    engineRef.current?.vrRig.setDesktopHandMode(hand);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    voiceGuide.setEnabled(next);
  };

  const handleExitGame = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    engineRef.current?.exitGameSafely();
  };

  const handleResetProgress = () => {
    saveProgress({
      highestStage: 1,
      completedStages: [],
      totalScore: 0,
      unlockedRewards: [],
      archiveSafeRoute: 'center',
      archiveCipherCode: [0, 2, 1, 3],
      enduranceIntensity: 'standard',
    });
    engineRef.current?.loadPreviewStage(1, 'menu');
  };

  const spec = STAGE_SPECS[telemetry.stage - 1];
  const isNativeApk = typeof window !== 'undefined' && Boolean(window.AtlantisNative);
  const hasQuestLauncher = isNativeApk && Boolean(window.AtlantisNative?.isQuestBrowserAvailable?.());

  const handleCalibrate = () => {
    engineRef.current?.vrRig.calibrateSeated();
    voiceGuide.speakClip('calibrated', 'high');
  };

  const handleLaunchQuestVR = () => {
    window.AtlantisNative?.launchQuestVR?.();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040b14] text-slate-100 select-none">
      {/* Isolated Full-Viewport WebGL / WebXR Canvas Mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && !autoExitReason && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040b14]/95 text-center p-6">
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-amber-400">در حال بازیابی بافت گرافیکی WebGL...</h2>
            <p className="text-sm text-slate-300">در صورت توقف طولانی، برنامه به‌صورت خودکار و ایمن خارج می‌شود.</p>
          </div>
        </div>
      )}

      {autoExitReason && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030a14] text-center p-6">
          <div className="max-w-md w-full bg-[#071525] border border-cyan-500/40 rounded-2xl p-6 space-y-4 shadow-2xl">
            <Power className="w-10 h-10 text-amber-400 mx-auto" />
            <h2 className="text-xl font-bold text-slate-100">خروج ایمن از بازی</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{autoExitReason}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>اجرای مجدد بازی</span>
            </button>
          </div>
        </div>
      )}

      {/* Minimal Immersive Corner HUD during gameplay — full telemetry lives inside 3D cockpit hologram */}
      <header className="fixed top-0 inset-x-0 z-10 pointer-events-none px-3.5 py-2.5 flex items-center justify-between gap-3">
        {telemetry.status !== 'playing' ? (
          <div className="pointer-events-auto bg-[#061322]/90 border border-slate-700/70 rounded-xl px-3.5 py-1.5 flex items-center gap-3">
            <span className="text-sm font-bold text-slate-100 whitespace-nowrap">آتلانتیس</span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-xs text-cyan-300 font-medium hidden sm:inline whitespace-nowrap">{spec.title}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleCalibrate}
            title="تنظیم مرکز دید ۳۶۰° (C)"
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-300 bg-[#061322]/75 hover:bg-slate-800 border border-cyan-500/35 rounded-xl transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>کالیبره دید</span>
          </button>
        )}

        {telemetry.status !== 'playing' && (
          <div className="pointer-events-auto bg-[#061322]/90 border border-slate-700/70 rounded-xl px-4 py-1.5 flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">زمان</span>
              <span className="font-telemetry font-bold text-amber-300 text-sm">
                {Math.max(0, Math.ceil(telemetry.timeLeft))}s
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">بدنه</span>
              <span className="font-telemetry font-bold text-emerald-400 text-sm">
                {Math.round(telemetry.hullIntegrity)}%
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">امتیاز</span>
              <span className="font-telemetry font-bold text-slate-100 text-sm">{telemetry.score}</span>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleVoice}
            title={voiceEnabled ? 'خاموش کردن راهنمای صوتی' : 'روشن کردن راهنمای صوتی'}
            className="p-2 text-slate-200 bg-[#061322]/80 hover:bg-slate-800 border border-slate-700/70 rounded-xl transition-colors cursor-pointer"
          >
            {voiceEnabled ? <Mic className="w-4 h-4 text-emerald-400" /> : <MicOff className="w-4 h-4 text-slate-400" />}
          </button>

          {!isNativeApk && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
              className="p-2 text-slate-200 bg-[#061322]/80 hover:bg-slate-800 border border-slate-700/70 rounded-xl transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4 text-cyan-400" />}
            </button>
          )}

          {(telemetry.xrSupported || hasQuestLauncher) && (
            <button
              type="button"
              onClick={telemetry.xrSupported ? handleToggleVR : handleLaunchQuestVR}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-lg"
            >
              <Headset className="w-4 h-4" />
              <span>
                {telemetry.xrActive
                  ? 'خروج VR'
                  : telemetry.xrSupported
                  ? 'ورود به VR واقعی'
                  : 'باز کردن در VR هدست'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExitGame}
            title="خروج ایمن"
            className="p-2 text-rose-300 bg-[#061322]/80 hover:bg-rose-950 border border-rose-500/40 rounded-xl transition-colors cursor-pointer"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        telemetry={telemetry}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        desktopHand={desktopHand}
        onSelectDesktopHand={handleSelectDesktopHand}
        onSelectStage={handleSelectStage}
        onCalibrate={handleCalibrate}
        onToggleShield={() => {
          engineRef.current?.vrRig.triggerDesktopAction('shield');
          voiceGuide.speakClip('shield_on', 'normal');
        }}
        onToggleVR={handleToggleVR}
        muted={muted}
        onToggleMute={handleToggleMute}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onExitGame={handleExitGame}
        onOpenBriefing={() => engineRef.current?.loadPreviewStage(telemetry.stage, 'briefing')}
        onIntensityChange={(mode) => engineRef.current?.setEnduranceIntensity(mode)}
        isNativeApk={isNativeApk}
        hasQuestLauncher={hasQuestLauncher}
        onLaunchQuestVR={handleLaunchQuestVR}
      />

      {/* Briefing / Stage Clear / Checkpoint Failure / Victory Modal */}
      <MissionOverlay
        telemetry={telemetry}
        onStartStage={handleSelectStage}
        onEnterVR={handleToggleVR}
        onCalibrate={handleCalibrate}
        onCloseMenu={() => engineRef.current?.loadPreviewStage(telemetry.stage, 'briefing')}
        onResetProgress={handleResetProgress}
        onExitGame={handleExitGame}
        isNativeApk={isNativeApk}
        hasQuestLauncher={hasQuestLauncher}
        onLaunchQuestVR={handleLaunchQuestVR}
      />
    </div>
  );
}
