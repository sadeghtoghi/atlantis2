import { soundEngine } from './audio';

export type VoiceClipId =
  | 'welcome'
  | 'calibrated'
  | 'shield_on'
  | 's1_intro'
  | 's1_watch1'
  | 's1_watch2'
  | 's1_touch_1'
  | 's1_touch_2'
  | 's1_touch_3'
  | 's1_touch_4'
  | 's1_keycard'
  | 's1_wrong'
  | 's1_fail'
  | 's1_clear'
  | 's2_intro'
  | 's2_w1_red'
  | 's2_w1_blue'
  | 's2_w1_yellow'
  | 's2_w2_red'
  | 's2_w2_blue'
  | 's2_w2_yellow'
  | 's2_fail'
  | 's2_clear'
  | 's3_intro'
  | 's3_p1'
  | 's3_p2'
  | 's3_p3'
  | 's3_p4'
  | 's3_p5'
  | 's3_fail'
  | 's3_clear'
  | 's4_intro'
  | 's4_moved'
  | 's4_rule_change'
  | 's4_c_cyan'
  | 's4_c_gold'
  | 's4_c_emerald'
  | 's4_c_ruby'
  | 's4_fail'
  | 's4_clear'
  | 's5_intro'
  | 's5_wheel'
  | 's5_o2'
  | 's5_beam'
  | 's5_exit'
  | 's5_fail'
  | 's5_clear'
  | 's6_intro'
  | 's6_left'
  | 's6_right'
  | 's6_up'
  | 's6_fail'
  | 's6_clear'
  | 's7_intro'
  | 's7_c_cyan'
  | 's7_c_gold'
  | 's7_c_emerald'
  | 's7_c_ruby'
  | 's7_levers'
  | 's7_orb'
  | 's7_final'
  | 's7_fail'
  | 's7_victory';

const STAGE_CLIPS: Record<number, VoiceClipId[]> = {
  1: ['s1_intro', 's1_watch1', 's1_watch2', 's1_touch_1', 's1_touch_2', 's1_touch_3', 's1_touch_4', 's1_keycard', 's1_wrong', 's1_fail', 's1_clear'],
  2: ['s2_intro', 's2_w1_red', 's2_w1_blue', 's2_w1_yellow', 's2_w2_red', 's2_w2_blue', 's2_w2_yellow', 's2_fail', 's2_clear'],
  3: ['s3_intro', 's3_p1', 's3_p2', 's3_p3', 's3_p4', 's3_p5', 's3_fail', 's3_clear'],
  4: ['s4_intro', 's4_moved', 's4_rule_change', 's4_c_cyan', 's4_c_gold', 's4_c_emerald', 's4_c_ruby', 's4_fail', 's4_clear'],
  5: ['s5_intro', 's5_wheel', 's5_o2', 's5_beam', 's5_exit', 's5_fail', 's5_clear'],
  6: ['s6_intro', 's6_left', 's6_right', 's6_up', 's6_fail', 's6_clear'],
  7: ['s7_intro', 's7_c_cyan', 's7_c_gold', 's7_c_emerald', 's7_c_ruby', 's7_levers', 's7_orb', 's7_final', 's7_fail', 's7_victory'],
};

function resolveClipFromText(text: string): VoiceClipId | null {
  if (!text) return null;

  // Stage 1
  if (text.includes('۱. ورود به شهر گمشده') || text.includes('ترتیب روشن شدن کریستال‌ها دقت کنید')) return 's1_intro';
  if (text.includes('گام 1 از ۲') || text.includes('گام ۱ از ۲: ترتیب نورانی')) return 's1_watch1';
  if (text.includes('گام ۲ از ۲: ترتیب نورانی')) return 's1_watch2';
  if (text.includes('حسگر ۱')) return 's1_touch_1';
  if (text.includes('حسگر ۲')) return 's1_touch_2';
  if (text.includes('حسگر ۳')) return 's1_touch_3';
  if (text.includes('حسگر ۴')) return 's1_touch_4';
  if (text.includes('کارت دسترسی جلوی شما')) return 's1_keycard';
  if (text.includes('کریستال اشتباه بود')) return 's1_wrong';
  if (text.includes('آب کابین پر شد')) return 's1_fail';
  if (text.includes('مرحله 1 با موفقیت') || text.includes('مرحله ۱ با موفقیت')) return 's1_clear';

  // Stage 2
  if (text.includes('۲. فرار از ایستگاه امنیتی')) return 's2_intro';
  if (text.includes('پهپاد قرمز آمد')) return 's2_w1_red';
  if (text.includes('پهپاد آبی آمد')) return 's2_w1_blue';
  if (text.includes('پهپاد زرد آمد')) return 's2_w1_yellow';
  if (text.includes('تغییر قانون موج ۲! برای قرمز')) return 's2_w2_red';
  if (text.includes('تغییر قانون موج ۲! برای آبی')) return 's2_w2_blue';
  if (text.includes('پهپاد زرد: اهرم‌های وسط')) return 's2_w2_yellow';
  if (text.includes('پهپادهای امنیتی سد راه شدند')) return 's2_fail';
  if (text.includes('مرحله 2 با موفقیت') || text.includes('مرحله ۲ با موفقیت')) return 's2_clear';

  // Stage 3
  if (text.includes('۳. فعال‌سازی نیروگاه')) return 's3_intro';
  if (text.includes('پیلاتس ۱ از ۵')) return 's3_p1';
  if (text.includes('پیلاتس ۲ از ۵')) return 's3_p2';
  if (text.includes('پیلاتس ۳ از ۵')) return 's3_p3';
  if (text.includes('پیلاتس ۴ از ۵')) return 's3_p4';
  if (text.includes('پیلاتس ۵ از ۵')) return 's3_p5';
  if (text.includes('فشار توربین بیش از حد')) return 's3_fail';
  if (text.includes('مرحله 3 با موفقیت') || text.includes('مرحله ۳ با موفقیت')) return 's3_clear';

  // Stage 4
  if (text.includes('۴. کشف راز آرشیو') || text.includes('۴ مکعب رنگی را به خاطر بسپارید')) return 's4_intro';
  if (text.includes('مکعب‌ها جابه‌جا شدند')) return 's4_moved';
  if (text.includes('تغییر قانون! روش قبلی')) return 's4_rule_change';
  if (text.includes('مکعب فیروزه‌ای')) return 's4_c_cyan';
  if (text.includes('مکعب طلایی')) return 's4_c_gold';
  if (text.includes('مکعب زمردی')) return 's4_c_emerald';
  if (text.includes('مکعب یاقوتی')) return 's4_c_ruby';
  if (text.includes('زمان دسترسی به آرشیو')) return 's4_fail';
  if (text.includes('مرحله 4 با موفقیت') || text.includes('مرحله ۴ با موفقیت')) return 's4_clear';

  // Stage 5
  if (text.includes('۵. فرار از شهر') || text.includes('حلقه طناب طلایی')) return 's5_intro';
  if (text.includes('فلکه برنجی سمت راست')) return 's5_wheel';
  if (text.includes('کپسول‌های اکسیژن سبز')) return 's5_o2';
  if (text.includes('تیرآهن سقوط کرد')) return 's5_beam';
  if (text.includes('در خروجی سبز رنگ')) return 's5_exit';
  if (text.includes('سطح آب به سقف رسید')) return 's5_fail';
  if (text.includes('مرحله 5 با موفقیت') || text.includes('مرحله ۵ با موفقیت')) return 's5_clear';

  // Stage 6
  if (text.includes('۶. نبرد هوایی') || text.includes('موشک‌های پهپادها را دفع کنید')) return 's6_intro';
  if (text.includes('پرنده نجات آسیب دید')) return 's6_fail';
  if (text.includes('مرحله 6 با موفقیت') || text.includes('مرحله ۶ با موفقیت')) return 's6_clear';

  // Stage 7
  if (text.includes('۷. مرحله نهایی')) return 's7_intro';
  if (text.includes('کریستال فیروزه‌ای')) return 's7_c_cyan';
  if (text.includes('کریستال طلایی')) return 's7_c_gold';
  if (text.includes('کریستال زمردی')) return 's7_c_emerald';
  if (text.includes('کریستال یاقوتی')) return 's7_c_ruby';
  if (text.includes('هر ۳ اهرم طلایی')) return 's7_levers';
  if (text.includes('گوی سبز در حال حرکت')) return 's7_orb';
  if (text.includes('هر دو کلید نجات آتلانتیس')) return 's7_final';
  if (text.includes('هسته مرکزی سقوط کرد')) return 's7_fail';
  if (text.includes('آتلانتیس نجات یافت!')) return 's7_victory';

  return null;
}

class VoiceGuideEngine {
  private enabled = true;
  private lastKey = '';
  private lastPlayedAt = 0;
  private audioCache = new Map<string, HTMLAudioElement>();
  private currentAudio: HTMLAudioElement | null = null;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) {
      this.stop();
    }
  }

  public isEnabled() {
    return this.enabled;
  }

  public preloadStage(stageId: number) {
    const ids: VoiceClipId[] = ['calibrated', 'shield_on', ...(STAGE_CLIPS[stageId] ?? [])];
    for (const id of ids) {
      this.getAudioElement(id);
    }
  }

  private getAudioElement(clipId: VoiceClipId): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    let el = this.audioCache.get(clipId);
    if (!el) {
      el = new Audio(`/audio/fa/${clipId}.mp3`);
      el.preload = 'auto';
      this.audioCache.set(clipId, el);
    }
    return el;
  }

  public speakClip(clipId: VoiceClipId, priority: 'normal' | 'high' = 'normal') {
    if (!this.enabled || soundEngine.isMuted()) return;

    const now = Date.now();
    if (clipId === this.lastKey && now - this.lastPlayedAt < 4500) {
      return;
    }
    if (priority === 'normal' && now - this.lastPlayedAt < 1350) {
      return;
    }

    this.lastKey = clipId;
    this.lastPlayedAt = now;

    if (priority === 'high') {
      this.stopCurrentAudio();
    } else if (this.currentAudio && !this.currentAudio.paused && !this.currentAudio.ended) {
      // Wait briefly or gently interrupt stale normal narration only after 1.6s
      this.stopCurrentAudio();
    }

    const audio = this.getAudioElement(clipId);
    if (!audio) return;

    try {
      audio.currentTime = 0;
      audio.volume = 0.96;
      this.currentAudio = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay restriction before first user gesture — ignore silently
        });
      }
    } catch {
      // Ignore playback errors
    }
  }

  public speak(text: string, priority: 'normal' | 'high' = 'normal') {
    if (!this.enabled || soundEngine.isMuted() || !text) return;

    const clipId = resolveClipFromText(text);
    if (clipId) {
      this.speakClip(clipId, priority);
      return;
    }

    // Fallback ONLY if a native Persian ('fa') OS voice is installed; never read Persian with an English voice
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        const voices = synth.getVoices();
        const faVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fa'));
        if (!faVoice) return;

        const now = Date.now();
        if (text === this.lastKey && now - this.lastPlayedAt < 5000) return;
        this.lastKey = text;
        this.lastPlayedAt = now;

        if (priority === 'high') synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'fa-IR';
        utterance.voice = faVoice;
        utterance.rate = 0.96;
        utterance.volume = 0.95;
        synth.speak(utterance);
      } catch {
        // Ignore TTS failure
      }
    }
  }

  private stopCurrentAudio() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.currentAudio = null;
    }
  }

  public stop() {
    this.stopCurrentAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}

export const voiceGuide = new VoiceGuideEngine();
