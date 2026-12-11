export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type GameStatus =
  | 'menu'
  | 'briefing'
  | 'playing'
  | 'stage_clear'
  | 'stage_failed'
  | 'victory';

export interface StageSpec {
  id: StageId;
  title: string;
  subtitle: string;
  therapeuticGoal: string;
  motorMovements: string;
  cognitiveChallenge: string;
  rewardItem: string;
  storyHook: string;
  durationSec: number;
  pilatesFocus?: string[];
}

export const STAGE_SPECS: StageSpec[] = [
  {
    id: 1,
    title: '۱. ورود به شهر گمشده',
    subtitle: 'کابین زیردریایی و دروازه آتلانتیس',
    therapeuticGoal: 'تعادل نشسته و کنترل تنه',
    motorMovements: 'انتقال وزن به راست و چپ، کشش دست به بالا، چرخش تنه و دسترسی مورب',
    cognitiveChallenge: 'حافظه ترتیبی (به خاطر سپردن توالی ۴ حسگر رنگی)',
    rewardItem: 'کارت دسترسی به ایستگاه مرکزی',
    storyHook: 'ورودی شهر آسیب دیده و آب وارد کابین می‌شود؛ چهار حسگر را به ترتیب درست فعال کنید تا دروازه باز شود.',
    durationSec: 95,
  },
  {
    id: 2,
    title: '۲. فرار از ایستگاه امنیتی',
    subtitle: 'راهروی لیزری و پهپادهای نگهبان',
    therapeuticGoal: 'هماهنگی چشم و دست و کنترل دوطرفه',
    motorMovements: 'سپر دفاعی با دست راست، انتخاب مسیر با دست چپ، اهرم هم‌زمان و حرکات متقاطع',
    cognitiveChallenge: 'توجه انتخابی و تغییر قانون رنگ‌ها (قرمز: سپر، آبی: لیزر، زرد: خروجی)',
    rewardItem: 'نقشه مخفی نیروگاه شهر',
    storyHook: 'سیستم امنیتی شما را دشمن شناسایی کرده؛ امواج لیزری و پهپادهای رنگی را با دستور درست خنثی کنید.',
    durationSec: 110,
  },
  {
    id: 3,
    title: '۳. فعال‌سازی نیروگاه زیرآبی',
    subtitle: 'اتاق توربین و چرخ‌دنده‌های مکانیکی',
    therapeuticGoal: 'تقویت عضلات و پیلاتس نشسته پیشرفته',
    motorMovements: 'Seated Spine Twist، Seated Mermaid، Seated Saw، Chest Expansion، Arm Circles',
    cognitiveChallenge: 'ترتیب و حل مسئله (راه‌اندازی ۴ چرخ‌دنده توربین بر اساس نشانه‌های تصویری)',
    rewardItem: 'باز شدن مسیر آرشیو مخفی',
    storyHook: 'برای قطع سامانه امنیتی باید نیروگاه مرکزی را با حرکات واقعی پیلاتس و بدون خطای ترتیبی روشن کنید.',
    durationSec: 150,
    pilatesFocus: [
      'Seated Spine Twist — چرخش تنه راست و چپ',
      'Seated Mermaid — خم جانبی و کشش دست',
      'Seated Saw — چرخش و دسترسی مورب کنترل‌شده',
      'Chest Expansion — گشودن بازوها و کنترل کتف',
      'Arm Circles — چرخش بازوها با ثبات تنه',
    ],
  },
  {
    id: 4,
    title: '۴. کشف راز آرشیو مخفی',
    subtitle: 'کتابخانه هولوگرافیک و مکعب‌های رمز',
    therapeuticGoal: 'حافظه کاری و انعطاف شناختی',
    motorMovements: 'دسترسی چندجهتی، چرخش تنه و جابه‌جایی فیزیکی مکعب‌های رمز',
    cognitiveChallenge: 'حافظه کاری و تغییر قانون رمزگذاری در میانه آزمون',
    rewardItem: 'کد کنترل سامانه مرکزی و رمز مسیر امن',
    storyHook: 'اطلاعات رمزگذاری‌شده فاش می‌کند یک سامانه خودکار شهر را عمداً در بحران قرار داده است.',
    durationSec: 120,
  },
  {
    id: 5,
    title: '۵. فرار از شهر در حال غرق شدن',
    subtitle: 'راهروهای سیل‌زده و درهای اضطراری',
    therapeuticGoal: 'استقامت عملکردی، کنترل تنه و مدیریت خستگی',
    motorMovements: 'کشیدن طناب فیزیکی، چرخاندن فلکه با دو دست، برداشت تجهیزات چپ/راست، خم شدن به جلو',
    cognitiveChallenge: 'انتخاب مسیر امن از میان ۳ خروجی بر اساس داده‌های آرشیو',
    rewardItem: 'رسیدن به سکوی پرتاب و وسیله پرنده نجات',
    storyHook: 'آب با سرعت بالا می‌آید؛ طناب اضطراری را بکشید، فلکه را بچرخانید و مسیر دارای اکسیژن کافی را انتخاب کنید.',
    durationSec: 130,
  },
  {
    id: 6,
    title: '۶. نبرد هوایی و فرار از پهپادها',
    subtitle: 'کابین پرنده نجات در آسمان و دره‌ها',
    therapeuticGoal: 'هماهنگی حرکتی، پیش‌بینی و توجه تقسیم‌شده',
    motorMovements: 'کنترل پرواز با دست راست، سپر با دست چپ، تنظیم موتور با دو دست، چرخش تنه و دریافت انرژی مورب',
    cognitiveChallenge: 'تشخیص الگوی حمله پهپادها و پیش‌بینی جهت حمله بعدی',
    rewardItem: 'رسیدن به مرکز فرماندهی نجات',
    storyHook: 'پرنده نجات به پرواز درآمده اما پهپادهای مهاجم با الگوهای متوالی شلیک می‌کنند؛ جهت بعدی را پیش‌بینی کنید!',
    durationSec: 120,
  },
  {
    id: 7,
    title: '۷. مرحله نهایی: نجات آتلانتیس',
    subtitle: 'مرکز فرماندهی هسته مرکزی',
    therapeuticGoal: 'یکپارچگی کامل شناختی-حرکتی',
    motorMovements: 'ترکیب تمام مهارت‌های تعادل نشسته، اهرم‌های چندجهتی، ثبات تنه و تصمیم‌گیری سریع',
    cognitiveChallenge: 'حل مسئله چهارمرحله‌ای: بازخوانی رمز آرشیو، اهرم‌ها، تثبیت انرژی و دستور نهایی نجات',
    rewardItem: 'نجات شهر آتلانتیس و بازماندگان',
    storyHook: 'تمام مهارت‌های ۶ مرحله قبل را برای خاموش کردن سامانه مخرب و فعال‌سازی بیکن نجات به کار بگیرید.',
    durationSec: 150,
  },
];

export interface KinematicsState {
  calibrated: boolean;
  trunkLeanX: number; // +right, -left (meters)
  trunkLeanZ: number; // +back, -forward (meters)
  trunkYaw: number; // radians (+left, -right)
  trunkStability: number; // 0..1 (1 = rock solid upright)
  leftHandLocal: [number, number, number];
  rightHandLocal: [number, number, number];
  leftGrabbing: boolean;
  rightGrabbing: boolean;
  leftTrigger: boolean;
  rightTrigger: boolean;
  crossBodyDetected: 'none' | 'left_to_right' | 'right_to_left' | 'both';
  overheadDetected: boolean;
  bilateralSpread: number; // meters between hands
}

export interface GameTelemetry {
  stage: StageId;
  status: GameStatus;
  objectiveText: string;
  subHintText: string;
  progress: number; // 0..1
  timeLeft: number;
  waterLevel: number; // 0..1
  hullIntegrity: number; // 0..100
  score: number;
  errors: number;
  completedStages: StageId[];
  unlockedRewards: string[];
  archiveSafeRoute: 'left' | 'center' | 'right';
  archiveCipherCode: number[]; // indices 0..3 remembered from Stage 4 for Stage 7
  xrSupported: boolean;
  xrActive: boolean;
  postureHint: string;
  enduranceIntensity: 'gentle' | 'standard' | 'intensive';
}

export interface SavedProgress {
  highestStage: StageId;
  completedStages: StageId[];
  totalScore: number;
  unlockedRewards: string[];
  archiveSafeRoute: 'left' | 'center' | 'right';
  archiveCipherCode: number[];
  enduranceIntensity: 'gentle' | 'standard' | 'intensive';
}
