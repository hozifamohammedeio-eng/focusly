import type { BuildingId, Difficulty, Phase } from "@/features/city3d/model";
import type { FloorOutcome } from "@/features/city3d/state";
import type { CityV2Summary } from "@/features/city3d/summary";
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
    unavailable: string; unavailableAfter: string; activeIn: (name: string, minutes: number) => string; activeNone: string;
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

const arSessions = (n: number) => n === 1 ? "جلسة واحدة" : n === 2 ? "جلستين" : n < 11 ? `${n} جلسات` : `${n} جلسة`;
const arMinutes = (n: number) => n === 0 ? "0 دقيقة" : n === 1 ? "دقيقة واحدة" : n === 2 ? "دقيقتين" : n < 11 ? `${n} دقايق` : `${n} دقيقة`;
const arCoins = (n: number) => n === 1 ? "عملة واحدة" : n === 2 ? "عملتين" : n > 2 && n < 11 ? `${n} عملات` : `${n} عملة`;
const enCoins = (n: number) => n === 1 ? "1 coin" : `${n} coins`;
const enMinutes = (n: number) => n === 1 ? "1 minute" : `${n} minutes`;

export const city3dCopy: Record<Locale, City3DStrings> = {
  ar: {
    title: "مدينتك", loading: "بنجهّز المدينة…", failed: "العرض 3D مش شغال على الجهاز ده دلوقتي.", retry: "جرّب تاني",
    canvasLabel: "مدينة ثلاثية الأبعاد. اسحب للدوران، وقرّب بالعجلة أو بإصبعين، أو استخدم الأسهم. اختار مبنى من القايمة تحت عشان تشوف بياناته",
    buildingsLabel: "المباني", close: "إغلاق البيانات", seeFinished: "شوف المدينة كاملة", skip: "تخطّي",
    summary: (h, need, done, others) => `برج المواظبة: ${h} من ${need} دور · ${done} من ${others} مباني خلصت`,
    of: (n, need) => `${n} من ${need}`,
    floorsOf: (need, full) => `من ${need} ${need < 11 ? "أدوار" : "دور"}${full ? "، خلص" : ""}`,
    height: "الارتفاع", focusTime: "وقت التركيز", remaining: "الباقي", complete: "خلص",
    metres: n => `${n} م`, minutes: m => m < 60 ? arMinutes(m) : `${+(m / 60).toFixed(1)} ساعة`,
    sessionsLeft: arSessions,
    startFocus: "جلسة تركيز = دور جديد", upgrade: name => `طوّره: ${name}`, maxed: "وصل لآخر تطوير",
    locked: (left, started) => `خلّص ${left} من المباني عشان ${started ? "تكمّل" : "تبدأ"} البرج`,
    difficulty: { goal: "الهدف الأكبر", easy: "سهل", medium: "متوسط", hard: "صعب" },
    upgrades: ["إضاءة الواجهة", "حدايق معلّقة", "تاج البرج"], upgradesDone: (n, total) => `التطويرات: ${n} من ${total}`,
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
    unavailable: "مش قادرين نقرأ مدينتك دلوقتي. تقدمك محفوظ، ومذاكرتك ومكافآتك شغالين عادي.",
    saving: "بنحفظ…", price: (cost, coins) => `التكلفة ${cost} عملة. رصيدك ${coins}.`, missing: n => `ناقصك ${n}.`,
    upgraded: (name, up) => `${name}: اتضاف "${up}".`, notEnough: "رصيدك مش مكفّي التطوير ده.", changed: "المدينة اتغيّرت من مكان تاني. دي آخر حالة محفوظة.",
    upgradeFailed: "التطوير ما اتأكدش. جرّب تاني، ومش هتدفع مرتين.",
    recovered: n => n === 1 ? "حفظنا لك مكافأة جلسة قديمة ما كانتش وصلت." : `حفظنا لك مكافآت ${arSessions(n)} قديمة ما كانتش وصلت.`,
    legacyNotice: "مدينتك بقت 3D وبتبدأ من الأول: كل جلسة تركيز كاملة بتبني دور. الـ XP والعملات بتوعك زي ما هم، ومبانيك القديمة محفوظة عندنا.", gotIt: "تمام",
    plan: {
      will: "الجلسة دي هتبني دور", willOpen: m => `الجلسة دي هتبني دور لو كمّلت ${arMinutes(m)}`, wont: "الجلسة دي مش هتبني دور",
      floor: (name, n, need, m) => `الدور ${n} من ${need} في ${name}. محتاج ${arMinutes(m)} تركيز على الأقل.`,
      tooShort: m => `عشان تبني دور، اختار ${arMinutes(m)} أو أكتر. الـ XP والعملات هيتحسبوا عادي.`,
      cap: n => `وصلت لحد النهارده: ${n} أدوار. الـ XP والعملات هيتحسبوا عادي.`,
      none: "هتبدأ من غير بناء. الـ XP والعملات هيتحسبوا عادي.", allComplete: "كل المباني خلصت. الـ XP والعملات هيتحسبوا عادي.",
      left: (n, cap) => `باقي لك النهارده ${n} من ${cap} أدوار`,
      pick: "المبنى", without: "ابدأ من غير بناء",
      wasComplete: name => `${name} خلص. اختار مبنى تاني أو ابدأ من غير بناء.`, wasLocked: name => `${name} لسه مقفول. اختار مبنى تاني أو ابدأ من غير بناء.`,
      unavailable: "مش قادرين نقرأ حالة المدينة دلوقتي، فمش هنقدر نقول لك الجلسة هتبني دور ولا لأ. الـ XP والعملات شغالين عادي.",
      unavailableAfter: "جلستك اتحفظت. مش قادرين نقرأ حالة المدينة دلوقتي.",
      activeIn: (name, m) => `بتبني في ${name}. الدور بيتضاف لما تنهي الجلسة بعد ${arMinutes(m)} تركيز أو أكتر.`, activeNone: "الجلسة دي من غير بناء.",
      grew: "مدينتك كبرت", see: "شوف مدينتك",
      waiting: "جلستك اتحفظت، بس المكافأة لسه ما وصلتش. هنجرّب تاني لوحدنا.",
      built: (name, n, need) => `اتبنى الدور ${n} من ${need} في ${name}.`,
      outcome: { floor: "اتبنى دور جديد.", too_short: "الجلسة كانت أقصر من المطلوب، فما اتبناش دور.", daily_cap: "وصلت لحد أدوار النهارده، فما اتبناش دور.", no_building: "الجلسة دي كانت من غير بناء.", building_complete: "المبنى ده كان خلص، فما اتبناش دور.", building_locked: "المبنى ده كان مقفول، فما اتبناش دور.", started_before_v2: "الجلسة دي بدأت قبل المدينة الجديدة، فمش بتبني دور.", error: "حصلت مشكلة في المدينة وما اتبناش دور. الـ XP والعملات اتحفظوا." },
    },
    home: { floors: "دور", buildings: (done, others) => `${done} من ${others} مباني خلصت`, next: (name, floors, need) => `الدور الجاي في ${name} · ${floors} من ${need}` },
    taskCoins: (earned, balance) => `كسبت ${arCoins(earned)} من المهمة. رصيدك لتطوير المدينة ${balance}.`,
    assistant: {
      floors: s => `مدينتك فيها ${s.floors} من ${s.totalFloors} دور.`,
      // Short on purpose: the chat bubble cuts long answers, and the last sentence must always be seen.
      city: s => [`مدينتك فيها ${s.floors} من ${s.totalFloors} دور، و${s.completed} من ${s.others} مباني خلصت.`, s.next ? `الدور الجاي في ${city3dCopy.ar.names[s.next.id]}.` : "",
        `معاك ${arCoins(s.coins)}${s.upgrades[0] ? `، وأقرب تطوير تمنه ${s.upgrades[0].cost}` : ""}.`, "أنا بقرا المدينة بس: التطوير والاختيار بإيدك من صفحة المدينة."].filter(Boolean).join(" "),
      unavailable: "مش قادر أقرا المدينة دلوقتي. تقدمك محفوظ.",
    },
    view2D: "العرض الخفيف 2D", view3D: "العرض 3D", pickHint: "اختار مبنى عشان تشوف تفاصيله وتبدأ فيه.",
    districts: ["وسط المدينة", "مباني متوسطة", "مباني صعبة"], lockedShort: "مقفول",
    why2D: {
      no_webgl: "المتصفح ده مش بيدعم الـ 3D، فدي مدينتك في العرض الخفيف. كل حاجة شغالة فيه.",
      software: "الـ 3D هيبقى بطيء على الجهاز ده، فدي مدينتك في العرض الخفيف. كل حاجة شغالة فيه.",
      weak: "اخترنا لك العرض الخفيف عشان يبقى سريع على جهازك. كل حاجة شغالة فيه.",
      failed: "الـ 3D وقف، فحوّلناك للعرض الخفيف. تقدمك محفوظ زي ما هو.",
      slow: "الـ 3D كان بطيء على جهازك، فحوّلناك للعرض الخفيف. تقدمك محفوظ زي ما هو.",
      forced: "وضع التجربة: بنعرض العرض الخفيف كأن الجهاز مش بيشغّل 3D.",
    },
    buildingLine: (name, floors, need, up) => `${name}: ${floors} من ${need} دور${up ? `، ${up} من 3 تطويرات` : ""}`,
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
      unavailable: "We can't read your city right now, so we can't say whether this session will build a floor. XP and coins work as usual.",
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
    view2D: "Light 2D view", view3D: "3D view", pickHint: "Pick a building to see its details and start on it.",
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
