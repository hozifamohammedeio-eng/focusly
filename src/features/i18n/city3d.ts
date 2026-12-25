import type { BuildingId, Difficulty, Phase } from "@/features/city3d/model";
import type { FloorOutcome } from "@/features/city3d/state";
import type { CityV2Summary } from "@/features/city3d/summary";
import type { Locale } from "./messages";
import { arabicCount, arabicWord } from "./plural";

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
  upgrades: [string, string, string]; upgradesDone: (n: number, total: number) => string;
  phases: Record<Phase["key"], string>;
  names: Record<BuildingId, string>;
  descriptions: Record<BuildingId, string>;
  tour: [TourStep, TourStep, TourStep, TourStep];
  tourBack: { body: string; next: string };
  textAlternative: string;
  unavailable: string; saving: string; price: (cost: number, coins: number) => string; missing: (n: number) => string;
  upgraded: (name: string, upgrade: string) => string; notEnough: string; changed: string; upgradeFailed: string;
  recovered: (n: number) => string; legacyNotice: string; gotIt: string;
  /** The timer: before, during and after a session. */
  plan: {
    will: string; willOpen: (minutes: number) => string; wont: string;
    floor: (name: string, n: number, need: number, minutes: number) => string; tooShort: (minutes: number) => string;
    cap: (n: number) => string; none: string; allComplete: string; left: (n: number, cap: number) => string;
    pick: string; without: string; wasComplete: (name: string) => string; wasLocked: (name: string) => string;
    /** The one line under the start button. */
    note: { floor: (n: number, name: string) => string; open: (minutes: number) => string; short: (minutes: number) => string; cap: (n: number) => string; none: string; complete: string };
    unavailableAfter: string; activeIn: (name: string, minutes: number) => string; activeNone: string;
    grew: string; see: string; waiting: string; built: (name: string, n: number, need: number) => string; outcome: Record<FloorOutcome, string>;
  };
  buildingLine: (name: string, floors: number, need: number, upgrades: number) => string;
  /** The 2D city and the switch between the two views. */
  view2D: string; view3D: string; pickHint: string; districts: [string, string, string]; lockedShort: string;
  /** Other pages that show the city. */
  home: { floors: string; buildings: (done: number, others: number) => string; next: (name: string, floors: number, need: number) => string };
  taskCoins: (earned: number, balance: number) => string;
  assistant: { floors: (s: CityV2Summary) => string; city: (s: CityV2Summary) => string; unavailable: string };
  why2D: Record<"no_webgl" | "software" | "weak" | "failed" | "slow" | "forced", string>;
};

const arSessions = (n: number, two = "جلستين") => arabicCount(n, { one: "جلسة واحدة", two, few: "جلسات", many: "جلسة" });
const arMinutes = (n: number, two = "دقيقتين") => arabicCount(n, { one: "دقيقة واحدة", two, few: "دقائق", many: "دقيقة" });
const arHours = (n: number) => Number.isInteger(n) ? arabicCount(n, { one: "ساعة واحدة", two: "ساعتان", few: "ساعات", many: "ساعة" }) : `${n} ساعة`;
const arCoins = (n: number, two = "عملتين") => arabicCount(n, { one: "عملة واحدة", two, few: "عملات", many: "عملة" });
const arFloors = (n: number) => arabicCount(n, { one: "طابق واحد", two: "طابقان", few: "طوابق", many: "طابقًا", other: "طابق" });
const arFloorWord = (n: number) => arabicWord(n, { few: "طوابق", many: "طابقًا", other: "طابق" });
const enCoins = (n: number) => n === 1 ? "1 coin" : `${n} coins`;
const enMinutes = (n: number) => n === 1 ? "1 minute" : `${n} minutes`;

export const city3dCopy: Record<Locale, City3DStrings> = {
  ar: {
    title: "مدينتك", loading: "جارٍ تجهيز المدينة…", failed: "العرض 3D لا يعمل على هذا الجهاز الآن.", retry: "حاول مرة أخرى",
    canvasLabel: "مدينة ثلاثية الأبعاد. اسحب للدوران، وقرّب بالعجلة أو بإصبعين، أو استخدم الأسهم. اختر مبنى من القائمة أدناه لعرض بياناته",
    buildingsLabel: "المباني", close: "إغلاق البيانات", seeFinished: "عرض المدينة كاملة", skip: "تخطّي",
    summary: (h, need, done, others) => `برج المواظبة: ${h} من ${need} ${arFloorWord(need)} · ${done} من ${others} مبنى مكتمل`,
    of: (n, need) => `${n} من ${need}`,
    floorsOf: (need, full) => `من ${need} ${arFloorWord(need)}${full ? "، مكتمل" : ""}`,
    height: "الارتفاع", focusTime: "وقت التركيز", remaining: "المتبقي", complete: "مكتمل",
    metres: n => `${n} م`, minutes: m => m < 60 ? arMinutes(m, "دقيقتان") : arHours(+(m / 60).toFixed(1)),
    sessionsLeft: n => arSessions(n, "جلستان"),
    startFocus: "ابدأ جلسة لبناء طابق", upgrade: name => `تطوير: ${name}`, maxed: "اكتملت كل التطويرات",
    locked: (left, started) => `أكمل ${arabicCount(left, { one: "مبنى واحدًا", two: "مبنيين", few: "مبانٍ", many: "مبنى" })} ${started ? "لمتابعة البرج" : "لبدء البرج"}`,
    difficulty: { goal: "الهدف الأكبر", easy: "سهل", medium: "متوسط", hard: "صعب" },
    upgrades: ["إضاءة الواجهة", "حدائق معلّقة", "تاج البرج"], upgradesDone: (n, total) => `التطويرات: ${n} من ${total}`,
    phases: { sunrise: "الشروق", day: "النهار", sunset: "المغرب", night: "الليل" },
    names: { hero: "برج المواظبة", lib: "مكتبة الصبر", arch: "بوابة المستقبل", wave: "برج النَّفَس الطويل", needle: "مرصد الهدف", deco: "برج البداية", hex: "برج التركيز", park: "حديقة الهدوء", sail: "برج الهمّة", twin: "برجا الصحبة", gem: "ورشة الإتقان", arena: "ساحة الإنجاز" },
    descriptions: { hero: "أعلى برج في المدينة. كل ما تبنيه يقرّبك منه", lib: "طوابق متراصّة مثل كومة كتب", arch: "برجان يلتقيان في الأعلى على شكل بوابة", wave: "واجهة متموّجة مثل أمواج البحر", needle: "برج مراقبة يطلّ على المدينة كلها", deco: "ناطحة سحاب متدرّجة", hex: "بلورة سداسية بحواف مضيئة", park: "قبة زجاجية وأشجار مضيئة", sail: "شراع زجاجي في وسط المدينة", twin: "برجان تصل بينهما جسور معلّقة", gem: "برج بيضاوي بهيكل ماسي", arena: "ملعب رياضي على البحر" },
    tour: [
      { title: "هذه مدينتك عند اكتمالها", body: "12 معلمًا تُبنى من دراستك أنت. شاهدها وهي ترتفع أمامك.", next: "تعرّف على البرج الأكبر" },
      { title: "برج المواظبة هو هدفك", body: "أعلى برج في المدينة، 60 طابقًا. كل مجموعة مبانٍ تكملها تفتح لك طوابق جديدة فيه.", next: "ما بعد البناء" },
      { title: "بعد البناء يأتي التطوير", body: "أضئ الواجهات، وازرع حدائق معلّقة، وضع تاجًا لكل برج.", next: "أنا مستعد" },
      { title: "والآن حان دورك", body: "عادت المدينة أرضًا خالية. كل جلسة تركيز تكملها تبني طابقًا، ونبدأ بمبنى سهل من 3 طوابق.", next: "ابدأ أول مبنى" },
    ],
    tourBack: { body: "أعدنا لك مدينتك كما تركتها. كل جلسة تركيز تكملها تبني طابقًا.", next: "العودة إلى مدينتي" },
    textAlternative: "حالة المباني",
    unavailable: "تعذّرت قراءة مدينتك الآن. تقدّمك محفوظ، ودراستك ومكافآتك تعمل كالمعتاد.",
    saving: "جارٍ الحفظ…", price: (cost, coins) => `التكلفة ${cost} عملة. رصيدك ${coins}.`, missing: n => `ينقصك ${n}.`,
    upgraded: (name, up) => `${name}: أُضيف "${up}".`, notEnough: "رصيدك لا يكفي لهذا التطوير.", changed: "تغيّرت المدينة من مكان آخر. هذه آخر حالة محفوظة.",
    upgradeFailed: "لم يتأكد التطوير. حاول مرة أخرى، ولن تدفع مرتين.",
    recovered: n => n === 1 ? "حفظنا لك مكافأة جلسة سابقة لم تكن قد وصلت." : n === 2 ? "حفظنا لك مكافأتي جلستين سابقتين لم تكونا قد وصلتا." : `حفظنا لك مكافآت ${arSessions(n)} سابقة لم تكن قد وصلت.`,
    legacyNotice: "أصبحت مدينتك 3D وتبدأ من البداية: كل جلسة تركيز كاملة تبني طابقًا. نقاط XP والعملات كما هي، ومبانيك القديمة محفوظة لدينا.", gotIt: "حسنًا",
    plan: {
      will: "ستبني هذه الجلسة طابقًا", willOpen: m => `ستبني هذه الجلسة طابقًا إذا أكملت ${arMinutes(m)}`, wont: "لن تبني هذه الجلسة طابقًا",
      floor: (name, n, need, m) => `الطابق ${n} من ${need} في ${name}. يتطلب ${arMinutes(m)} تركيز على الأقل.`,
      tooShort: m => `لبناء طابق، اختر ${arMinutes(m)} أو أكثر. وتُحتسب نقاط XP والعملات كالمعتاد.`,
      cap: n => `وصلت إلى حد اليوم: ${arFloors(n)}. وتُحتسب نقاط XP والعملات كالمعتاد.`,
      none: "ستبدأ بدون بناء، وتُحتسب نقاط XP والعملات كالمعتاد.", allComplete: "اكتملت كل المباني. وتُحتسب نقاط XP والعملات كالمعتاد.",
      left: (n, cap) => `المتبقي اليوم: ${n} من ${cap} ${arFloorWord(cap)}`,
      pick: "المبنى", without: "ابدأ بدون بناء",
      wasComplete: name => `${name}: مكتمل. اختر مبنى آخر أو ابدأ بدون بناء.`, wasLocked: name => `${name}: مقفل حتى الآن. اختر مبنى آخر أو ابدأ بدون بناء.`,
      note: { floor: (n, name) => `ستبني الطابق ${n} في ${name}`, open: m => `أكمل ${arMinutes(m)} لتبني طابقًا`, short: m => `اختر ${arMinutes(m)} أو أكثر لتبني طابقًا`, cap: n => `وصلت إلى حد اليوم: ${arFloors(n)}`, none: "جلسة بدون بناء", complete: "اكتملت كل المباني" },
      unavailableAfter: "حُفظت جلستك. تعذّرت قراءة حالة المدينة الآن.",
      activeIn: (name, m) => `البناء في ${name}. يُضاف الطابق عند إنهاء الجلسة بعد ${arMinutes(m)} تركيز أو أكثر.`, activeNone: "هذه الجلسة بدون بناء.",
      grew: "توسّعت مدينتك", see: "عرض مدينتك",
      waiting: "حُفظت جلستك، لكن المكافأة لم تصل بعد. سنعيد المحاولة تلقائيًا.",
      built: (name, n, need) => `اكتمل بناء الطابق ${n} من ${need} في ${name}.`,
      outcome: { floor: "اكتمل بناء طابق جديد.", too_short: "كانت الجلسة أقصر من المطلوب، فلم يُبنَ طابق.", daily_cap: "وصلت إلى حد طوابق اليوم، فلم يُبنَ طابق.", no_building: "كانت هذه الجلسة بدون بناء.", building_complete: "كان هذا المبنى مكتملًا، فلم يُبنَ طابق.", building_locked: "كان هذا المبنى مقفلًا، فلم يُبنَ طابق.", started_before_v2: "بدأت هذه الجلسة قبل المدينة الجديدة، لذلك لا تبني طابقًا.", error: "حدثت مشكلة في المدينة ولم يُبنَ طابق. حُفظت نقاط XP والعملات." },
    },
    home: { floors: "طابقًا", buildings: (done, others) => `${done} من ${others} مبنى مكتمل`, next: (name, floors, need) => `الطابق التالي في ${name} · ${floors} من ${need}` },
    taskCoins: (earned, balance) => `حصلت على ${arCoins(earned)} من المهمة. رصيدك لتطوير المدينة ${balance}.`,
    assistant: {
      floors: s => `في مدينتك ${s.floors} من ${s.totalFloors} ${arFloorWord(s.totalFloors)}.`,
      // Short on purpose: the chat bubble cuts long answers, and the last sentence must always be seen.
      city: s => [`في مدينتك ${s.floors} من ${s.totalFloors} ${arFloorWord(s.totalFloors)}، واكتمل ${s.completed} من ${s.others} مبنى.`, s.next ? `الطابق التالي في ${city3dCopy.ar.names[s.next.id]}.` : "",
        `لديك ${arCoins(s.coins, "عملتان")}${s.upgrades[0] ? `، وأقرب تطوير بتكلفة ${s.upgrades[0].cost}` : ""}.`, "يمكنني قراءة المدينة فقط: التطوير والاختيار من صفحة المدينة."].filter(Boolean).join(" "),
      unavailable: "تعذّرت قراءة المدينة الآن. تقدّمك محفوظ.",
    },
    view2D: "العرض الخفيف 2D", view3D: "عرض المدينة ثلاثية الأبعاد", pickHint: "اختر مبنى لعرض تفاصيله والبدء فيه.",
    districts: ["وسط المدينة", "مبانٍ متوسطة", "مبانٍ صعبة"], lockedShort: "مقفل",
    why2D: {
      no_webgl: "لا يدعم هذا المتصفح العرض 3D، لذلك تظهر مدينتك في العرض الخفيف. كل شيء يعمل فيه.",
      software: "سيكون العرض 3D بطيئًا على هذا الجهاز، لذلك تظهر مدينتك في العرض الخفيف. كل شيء يعمل فيه.",
      weak: "اخترنا لك العرض الخفيف ليكون سريعًا على جهازك. كل شيء يعمل فيه.",
      failed: "توقف العرض 3D، فانتقلنا إلى العرض الخفيف. تقدّمك محفوظ كما هو.",
      slow: "كان العرض 3D بطيئًا على جهازك، فانتقلنا إلى العرض الخفيف. تقدّمك محفوظ كما هو.",
      forced: "وضع التجربة: يظهر العرض الخفيف كما لو أن الجهاز لا يشغّل 3D.",
    },
    buildingLine: (name, floors, need, up) => `${name}: ${floors} من ${need} ${arFloorWord(need)}${up ? `، ${up} من 3 تطويرات` : ""}`,
  },
  en: {
    title: "Your city", loading: "Preparing your city…", failed: "The 3D view isn't working on this device right now.", retry: "Try again",
    canvasLabel: "3D city. Drag to rotate, zoom with the wheel or two fingers, or use the arrow keys. Pick a building from the list below to see its details",
    buildingsLabel: "Buildings", close: "Close details", seeFinished: "See the full city", skip: "Skip",
    summary: (h, need, done, others) => `Perseverance Tower: ${h} of ${need} floors · ${done} of ${others} buildings complete`,
    of: (n, need) => `${n} of ${need}`,
    floorsOf: (need, full) => `of ${need} floors${full ? ", complete" : ""}`,
    height: "Height", focusTime: "Focus time", remaining: "Left", complete: "Complete",
    metres: n => `${n} m`, minutes: m => m < 60 ? `${m} min` : `${+(m / 60).toFixed(1)} h`,
    sessionsLeft: n => n === 1 ? "1 session" : `${n} sessions`,
    startFocus: "Focus session = new floor", upgrade: name => `Upgrade: ${name}`, maxed: "Fully upgraded",
    locked: (left, started) => `Complete ${left} more ${left === 1 ? "building" : "buildings"} to ${started ? "continue" : "start"} the tower`,
    difficulty: { goal: "The big goal", easy: "Easy", medium: "Medium", hard: "Hard" },
    upgrades: ["Facade lights", "Hanging gardens", "Crown"], upgradesDone: (n, total) => `Upgrades: ${n} of ${total}`,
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
    unavailable: "We can't read your city right now. Your progress is saved, and focus and rewards work as usual.",
    saving: "Saving…", price: (cost, coins) => `Costs ${cost} coins. You have ${coins}.`, missing: n => `You need ${n} more.`,
    upgraded: (name, up) => `${name}: ${up} added.`, notEnough: "You don't have enough coins for this upgrade.", changed: "Your city changed somewhere else. This is the latest saved state.",
    upgradeFailed: "The upgrade wasn't confirmed. Try again; you won't be charged twice.",
    recovered: n => n === 1 ? "We saved a reward from an earlier session that hadn't arrived." : `We saved rewards from ${n} earlier sessions that hadn't arrived.`,
    legacyNotice: "Your city is now 3D and starts fresh: every full focus session builds a floor. Your XP and coins are unchanged, and your old buildings are kept.", gotIt: "Got it",
    plan: {
      will: "This session will build a floor", willOpen: m => `This session will build a floor if you reach ${enMinutes(m)}`, wont: "This session won't build a floor",
      floor: (name, n, need, m) => `Floor ${n} of ${need} in ${name}. Needs at least ${enMinutes(m)} of focus.`,
      tooShort: m => `To build a floor, choose ${enMinutes(m)} or more. XP and coins still count.`,
      cap: n => `You've reached today's limit of ${n} floors. XP and coins still count.`,
      none: "You're starting without building. XP and coins still count.", allComplete: "Every building is complete. XP and coins still count.",
      left: (n, cap) => `${n} of ${cap} floors left today`,
      pick: "Building", without: "Start without building",
      wasComplete: name => `${name} is complete. Pick another building or start without building.`, wasLocked: name => `${name} is still locked. Pick another building or start without building.`,
      note: { floor: (n, name) => `You'll build floor ${n} in ${name}`, open: m => `Reach ${enMinutes(m)} to build a floor`, short: m => `Choose ${enMinutes(m)} or more to build a floor`, cap: n => `You've reached today's limit of ${n} floors`, none: "This session won't build", complete: "Every building is complete" },
      unavailableAfter: "Your session is saved. We can't read your city right now.",
      activeIn: (name, m) => `Building in ${name}. The floor is added when you end the session after ${enMinutes(m)} of focus or more.`, activeNone: "This session isn't building.",
      grew: "Your city just grew", see: "See your city",
      waiting: "Your session is saved, but the reward hasn't arrived yet. We'll try again automatically.",
      built: (name, n, need) => `Floor ${n} of ${need} built in ${name}.`,
      outcome: { floor: "A new floor was built.", too_short: "The session was shorter than needed, so no floor was built.", daily_cap: "You'd reached today's floor limit, so no floor was built.", no_building: "This session was without building.", building_complete: "That building was already complete, so no floor was built.", building_locked: "That building was locked, so no floor was built.", started_before_v2: "This session started before the new city, so it doesn't build a floor.", error: "Something went wrong in the city and no floor was built. Your XP and coins are saved." },
    },
    home: { floors: "floors", buildings: (done, others) => `${done} of ${others} buildings complete`, next: (name, floors, need) => `Next floor: ${name} · ${floors} of ${need}` },
    taskCoins: (earned, balance) => `This task earned ${enCoins(earned)}. You have ${balance} for city upgrades.`,
    assistant: {
      floors: s => `Your City has ${s.floors} of ${s.totalFloors} floors.`,
      city: s => [`Your City has ${s.floors} of ${s.totalFloors} floors, ${s.completed} of ${s.others} buildings complete.`, s.next ? `Next floor: ${city3dCopy.en.names[s.next.id]}.` : "",
        `You have ${enCoins(s.coins)}${s.upgrades[0] ? `; the nearest upgrade costs ${s.upgrades[0].cost}` : ""}.`, "I can only read your City: you upgrade and choose on the City page."].filter(Boolean).join(" "),
      unavailable: "I can't read your City right now. Your progress is safe.",
    },
    view2D: "Light 2D view", view3D: "Show the 3D city", pickHint: "Pick a building to see its details and start on it.",
    districts: ["City centre", "Medium buildings", "Hard buildings"], lockedShort: "Locked",
    why2D: {
      no_webgl: "This browser doesn't support 3D, so here is your city in the light view. Everything works here.",
      software: "3D would be slow on this device, so here is your city in the light view. Everything works here.",
      weak: "We picked the light view so your city stays fast on this device. Everything works here.",
      failed: "3D stopped, so we switched to the light view. Your progress is exactly as it was.",
      slow: "3D was slow on this device, so we switched to the light view. Your progress is exactly as it was.",
      forced: "Test mode: showing the light view as if this device couldn't run 3D.",
    },
    buildingLine: (name, floors, need, up) => `${name}: ${floors} of ${need} floors${up ? `, ${up} of 3 upgrades` : ""}`,
  },
};
