import type { BuildingId, Difficulty, Phase } from "@/features/city3d/model";
import type { Locale } from "./messages";

type TourStep = { title: string; body: string; next: string };

export type City3DStrings = {
  title: string; loading: string; failed: string; retry: string;
  canvasLabel: string; buildingsLabel: string; close: string; seeFinished: string; skip: string;
  summary: (heroFloors: number, heroNeed: number, done: number, others: number) => string;
  of: (n: number, need: number) => string;
  floorsOf: (need: number, full: boolean) => string;
  height: string; focusTime: string; remaining: string; complete: string;
  metres: (n: number) => string; minutes: (m: number) => string;
  sessionsLeft: (n: number) => string;
  startFocus: string; upgrade: (name: string) => string; maxed: string;
  locked: (left: number, started: boolean) => string;
  difficulty: Record<Difficulty, string>;
  upgrades: [string, string, string];
  phases: Record<Phase["key"], string>;
  names: Record<BuildingId, string>;
  descriptions: Record<BuildingId, string>;
  tour: [TourStep, TourStep, TourStep, TourStep];
  tourBack: { body: string; next: string };
  textAlternative: string;
  buildingLine: (name: string, floors: number, need: number, upgrades: number) => string;
};

const arSessions = (n: number) => n === 1 ? "جلسة واحدة" : n === 2 ? "جلستين" : n < 11 ? `${n} جلسات` : `${n} جلسة`;

export const city3dCopy: Record<Locale, City3DStrings> = {
  ar: {
    title: "مدينتك", loading: "بنجهّز المدينة…", failed: "العرض 3D مش شغال على الجهاز ده دلوقتي.", retry: "جرّب تاني",
    canvasLabel: "مدينة ثلاثية الأبعاد. اسحب للدوران، وقرّب بالعجلة أو بإصبعين، أو استخدم الأسهم. اختار مبنى من القايمة تحت عشان تشوف بياناته",
    buildingsLabel: "المباني", close: "إغلاق البيانات", seeFinished: "شوف المدينة كاملة", skip: "تخطّي",
    summary: (h, need, done, others) => `برج المواظبة: ${h} من ${need} دور · ${done} من ${others} مباني خلصت`,
    of: (n, need) => `${n} من ${need}`,
    floorsOf: (need, full) => `من ${need} ${need < 11 ? "أدوار" : "دور"}${full ? "، خلص" : ""}`,
    height: "الارتفاع", focusTime: "وقت التركيز", remaining: "الباقي", complete: "خلص",
    metres: n => `${n} م`, minutes: m => m < 60 ? `${m} دقيقة` : `${+(m / 60).toFixed(1)} ساعة`,
    sessionsLeft: arSessions,
    startFocus: "جلسة تركيز = دور جديد", upgrade: name => `طوّره: ${name}`, maxed: "وصل لآخر تطوير",
    locked: (left, started) => `خلّص ${left} من المباني عشان ${started ? "تكمّل" : "تبدأ"} البرج`,
    difficulty: { goal: "الهدف الأكبر", easy: "سهل", medium: "متوسط", hard: "صعب" },
    upgrades: ["إضاءة الواجهة", "حدايق معلّقة", "تاج البرج"],
    phases: { sunrise: "الشروق", day: "النهار", sunset: "المغرب", night: "الليل" },
    names: { hero: "برج المواظبة", lib: "مكتبة الصبر", arch: "بوابة المستقبل", wave: "برج النَفَس الطويل", needle: "مرصد الهدف", deco: "برج البداية", hex: "برج التركيز", park: "حديقة الهدوء", sail: "برج الهمّة", twin: "برجين الصحبة", gem: "ورشة الإتقان", arena: "ساحة الإنجاز" },
    descriptions: { hero: "أعلى برج في المدينة. كل اللي بتبنيه بيوصّلك له", lib: "طوابق متراكبة زي رصّة كتب", arch: "برجين بيتقابلوا فوق في بوابة", wave: "واجهة متموّجة زي الموج", needle: "برج مراقبة شايف المدينة كلها", deco: "ناطحة سحاب متدرّجة", hex: "كريستالة سداسية بحواف منوّرة", park: "قبة زجاج وأشجار مضيئة", sail: "شراع زجاج على وسط المدينة", twin: "برجين بينهم جسور معلّقة", gem: "برج بيضاوي بهيكل ماسي", arena: "استاد على البحر" },
    tour: [
      { title: "دي مدينتك لما تخلص", body: "12 معلم بيتبنوا من مذاكرتك إنت. بص عليها وهي بتطلع قدامك.", next: "وإيه البرج الكبير ده؟" },
      { title: "برج المواظبة هو هدفك", body: "أعلى برج في المدينة، 60 دور. كل مجموعة مباني تخلّصها بتفتح لك أدوار جديدة فيه.", next: "وبعد ما أخلص البناء؟" },
      { title: "بعد البناء ييجي التطوير", body: "نوّر الواجهات، وازرع حدايق معلّقة، وحط تاج لكل برج.", next: "أنا جاهز" },
      { title: "ودلوقتي دورك", body: "المدينة رجعت أرض فاضية. كل جلسة تركيز تخلّصها بتبني دور، وهنبدأ بمبنى سهل من 3 أدوار.", next: "ابدأ أول مبنى" },
    ],
    tourBack: { body: "رجّعنا لك مدينتك زي ما سبتها. كل جلسة تركيز تخلّصها بتبني دور.", next: "ارجع لمدينتي" },
    textAlternative: "حالة المباني",
    buildingLine: (name, floors, need, up) => `${name}: ${floors} من ${need} دور${up ? `، ${up} من 3 تطويرات` : ""}`,
  },
  en: {
    title: "Your city", loading: "Preparing your city…", failed: "The 3D view isn't working on this device right now.", retry: "Try again",
    canvasLabel: "3D city. Drag to rotate, zoom with the wheel or two fingers, or use the arrow keys. Pick a building from the list below to see its details",
    buildingsLabel: "Buildings", close: "Close details", seeFinished: "See the finished city", skip: "Skip",
    summary: (h, need, done, others) => `Perseverance Tower: ${h} of ${need} floors · ${done} of ${others} buildings complete`,
    of: (n, need) => `${n} of ${need}`,
    floorsOf: (need, full) => `of ${need} floors${full ? ", complete" : ""}`,
    height: "Height", focusTime: "Focus time", remaining: "Left", complete: "Complete",
    metres: n => `${n} m`, minutes: m => m < 60 ? `${m} min` : `${+(m / 60).toFixed(1)} h`,
    sessionsLeft: n => n === 1 ? "1 session" : `${n} sessions`,
    startFocus: "Focus session = new floor", upgrade: name => `Upgrade: ${name}`, maxed: "Fully upgraded",
    locked: (left, started) => `Complete ${left} more ${left === 1 ? "building" : "buildings"} to ${started ? "continue" : "start"} the tower`,
    difficulty: { goal: "The big goal", easy: "Easy", medium: "Medium", hard: "Hard" },
    upgrades: ["Facade lights", "Hanging gardens", "Crown"],
    phases: { sunrise: "Sunrise", day: "Day", sunset: "Sunset", night: "Night" },
    names: { hero: "Perseverance Tower", lib: "Patience Library", arch: "Future Gate", wave: "Endurance Tower", needle: "Goal Observatory", deco: "Beginnings Tower", hex: "Focus Tower", park: "Calm Gardens", sail: "Ambition Tower", twin: "Companion Towers", gem: "Mastery Tower", arena: "Achievement Arena" },
    descriptions: { hero: "The tallest tower in the city. Everything you build leads here", lib: "Floors stacked like a pile of books", arch: "Two towers that meet at the top in a gate", wave: "A facade that ripples like the sea", needle: "A lookout tower that sees the whole city", deco: "A stepped skyscraper", hex: "A hexagonal crystal with glowing edges", park: "A glass dome with glowing trees", sail: "A glass sail in the middle of the city", twin: "Two towers joined by sky bridges", gem: "An oval tower with a diamond frame", arena: "A stadium by the sea" },
    tour: [
      { title: "This is your finished city", body: "12 landmarks built from your own studying. Watch them rise.", next: "And the big tower?" },
      { title: "Perseverance Tower is your goal", body: "The tallest tower in the city, 60 floors. Every group of buildings you complete opens new floors in it.", next: "And after building?" },
      { title: "Then come the upgrades", body: "Light up the facades, plant hanging gardens and give every tower a crown.", next: "I'm ready" },
      { title: "Now it's your turn", body: "The city is empty land again. Every focus session you complete builds a floor. We'll start with an easy 3-floor building.", next: "Start my first building" },
    ],
    tourBack: { body: "Your city is back just as you left it. Every focus session you complete builds a floor.", next: "Back to my city" },
    textAlternative: "Building status",
    buildingLine: (name, floors, need, up) => `${name}: ${floors} of ${need} floors${up ? `, ${up} of 3 upgrades` : ""}`,
  },
};
