import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Hand,
  Headset,
  Shield,
  Volume2,
  VolumeX,
  BookOpen,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Power,
} from 'lucide-react';
import { GameTelemetry, STAGE_SPECS, StageId } from '../game/types';

interface ControlDockProps {
  telemetry: GameTelemetry;
  collapsed: boolean;
  onToggleCollapse: () => void;
  desktopHand: 'left' | 'right';
  onSelectDesktopHand: (hand: 'left' | 'right') => void;
  onSelectStage: (stage: StageId) => void;
  onCalibrate: () => void;
  onToggleShield: () => void;
  onToggleVR: () => void;
  muted: boolean;
  onToggleMute: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onExitGame: () => void;
  onOpenBriefing: () => void;
  onIntensityChange: (mode: 'gentle' | 'standard' | 'intensive') => void;
  isNativeApk?: boolean;
  hasQuestLauncher?: boolean;
  onLaunchQuestVR?: () => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  telemetry,
  collapsed,
  onToggleCollapse,
  desktopHand,
  onSelectDesktopHand,
  onSelectStage,
  onCalibrate,
  onToggleShield,
  onToggleVR,
  muted,
  onToggleMute,
  voiceEnabled,
  onToggleVoice,
  isFullscreen,
  onToggleFullscreen,
  onExitGame,
  onOpenBriefing,
  onIntensityChange,
  isNativeApk = false,
  hasQuestLauncher = false,
  onLaunchQuestVR,
}) => {
  return (
    <div
      className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(980px,96vw)] transition-transform duration-200 ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Handle */}
      <div className="flex justify-center mb-1">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-slate-200 bg-[#071525]/95 border border-cyan-500/30 rounded-t-lg hover:bg-[#0d2238] transition-colors cursor-pointer whitespace-nowrap"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5 text-cyan-400" /> : <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />}
          <span>{collapsed ? 'نمایش کنترل‌ها' : 'مخفی کردن کنترل‌ها (H)'}</span>
        </button>
      </div>

      {/* Main Dock Surface (Solid translucent dark obsidian — zero backdrop-blur over WebGL) */}
      <div className="bg-[#061322]/95 border border-slate-700/80 rounded-xl px-4 py-3 shadow-2xl space-y-2.5">
        {/* Row 1: 7 Connected Stage Switcher */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex items-center gap-1 bg-[#0b1f34] p-1 rounded-lg">
            {STAGE_SPECS.map((s) => {
              const active = telemetry.stage === s.id;
              const done = telemetry.completedStages.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStage(s.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : done
                      ? 'bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900/80'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                  title={s.title}
                >
                  <span className="font-telemetry ml-1">{s.id}.</span>
                  <span>{s.title.replace(/^\d+\.\s*/, '')}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenBriefing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>راهنما و مراحل</span>
          </button>
        </div>

        {/* Row 2: VR Headset, Calibration, Voice Guide, Fullscreen & Safe Exit */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {(telemetry.xrSupported || isNativeApk) && (
              <button
                type="button"
                onClick={
                  telemetry.xrSupported
                    ? onToggleVR
                    : hasQuestLauncher && onLaunchQuestVR
                    ? onLaunchQuestVR
                    : onCalibrate
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  telemetry.xrActive
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                <Headset className="w-3.5 h-3.5" />
                <span>
                  {telemetry.xrActive
                    ? 'خروج از حالت VR'
                    : telemetry.xrSupported
                    ? 'ورود به VR واقعی (Quest)'
                    : hasQuestLauncher
                    ? 'اجرا در VR کامل هدست'
                    : 'نمای ۳۶۰° هدست (کالیبره)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onCalibrate}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
              <span>کالیبره (C)</span>
            </button>

            <button
              type="button"
              onClick={onToggleShield}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>سپر (F)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Desktop Hand Toggle */}
            <div className="flex items-center gap-1 bg-[#0b1f34] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => onSelectDesktopHand('right')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  desktopHand === 'right' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Hand className="w-3 h-3" />
                <span>دست راست (2)</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectDesktopHand('left')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  desktopHand === 'left' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Hand className="w-3 h-3" />
                <span>دست چپ (1)</span>
              </button>
            </div>

            {/* Stage 5 Endurance Pacing Selector */}
            <div className="flex items-center gap-1 bg-[#0b1f34] p-0.5 rounded-lg">
              {(['gentle', 'standard', 'intensive'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onIntensityChange(mode)}
                  className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    telemetry.enduranceIntensity === mode
                      ? 'bg-slate-200 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'gentle' ? 'ملایم' : mode === 'standard' ? 'متعادل' : 'چالشی'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleVoice}
              title={voiceEnabled ? 'خاموش کردن راهنمای صوتی' : 'روشن کردن راهنمای صوتی'}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                voiceEnabled ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {voiceEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span>راهنمای صوتی</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
              className="p-1.5 text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4 text-cyan-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'فعال کردن صدا' : 'قطع صدا'}
              className="p-1.5 text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
            </button>

            <button
              type="button"
              onClick={onExitGame}
              title="خروج ایمن از بازی"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
