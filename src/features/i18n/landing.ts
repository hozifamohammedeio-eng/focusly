/** The first visit: one focus session told by scrolling, then two local demos and the student's progress. */
export const landingCopy = {
  en: {
    skip: "Skip to content", navigation: "Main navigation", dashboard: "Go to Dashboard",
    first: "Focus today.", second: "Build your tomorrow.",
    intro: "Focusly organizes your studying and turns every focus session into progress you can see.",
    start: "Get started free", login: "Log in", trial: "Try without an account", hint: "Scroll to start a session",
    steps: [
      ["Pick one task.", "Review chapter four. 25 minutes."],
      ["Start focusing.", "The drop fills with every focused minute."],
      ["Session complete.", "Your time is now progress, saved in your study history."],
    ],
    city: ["Every session builds a floor.", "A session of 25 minutes or more grows your city. At its centre is the tallest tower of all: 60 floors."],
    floor: "New floor",
    plan: {
      title: "A week that fits you.", text: "Choose your subjects and free time, and the AI planner drafts your week. Nothing is saved until you approve it.",
      head: "Your week", make: "Plan my week", wait: "Fitting your subjects into your free time…", done: "This is a draft. Review and edit it before saving.",
      rows: [["Wednesday", "Chemistry"], ["Thursday", "Physics"], ["Thursday", "English"], ["Friday", "Math"]],
    },
    chat: {
      title: "Ask in your own words.", text: "Your Study Companion understands plain words, and sets up tasks, reminders and plans with you.",
      request: "Remind me to review chemistry tomorrow at 6 PM.", offer: "I’ll add a reminder to review chemistry tomorrow at 6:00 PM.",
      added: "Done. I’ll remind you tomorrow at 6:00 PM.", refused: "Okay, nothing was added.", yes: "Add", no: "Cancel", again: "Try again",
    },
    progress: {
      title: "Follow your progress.", text: "Your time every day, and your achievements turning from drops into crystals.", note: "Sample numbers, for illustration.",
      days: ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], badges: ["First focus", "Five sessions", "Focus hour", "Ten tasks", "Subject expert"],
    },
    end: ["Start your first 25 minutes.", "Create your account, pick your subjects and daily goal, and begin."],
    tag: "Study planning, focus, and progress. Together.",
    more: "Footer", features: "Features", how: "How it works", signup: "Create account", privacy: "Privacy", terms: "Terms",
  },
  ar: {
    skip: "انتقل إلى المحتوى", navigation: "التنقل الرئيسي", dashboard: "لوحة التحكم",
    first: "ركّز اليوم،", second: "واصنع غدك.",
    intro: "ينظّم Focusly دراستك، ويحوّل كل جلسة تركيز إلى تقدّم تراه أمامك.",
    start: "ابدأ مجانًا", login: "دخول", trial: "جرّب دون حساب", hint: "مرّر لأسفل لبدء جلسة",
    steps: [
      ["اختر مهمة واحدة.", "مراجعة الفصل الرابع، 25 دقيقة."],
      ["ابدأ التركيز.", "تمتلئ القطرة مع كل دقيقة تركيز."],
      ["اكتملت جلستك.", "تحوّل وقتك إلى إنجاز محفوظ في سجل دراستك."],
    ],
    city: ["كل جلسة تبني طابقًا.", "كل جلسة من 25 دقيقة أو أكثر توسّع مدينتك. وفي قلبها برج المواظبة، أعلى أبراجها: 60 طابقًا."],
    floor: "طابق جديد",
    plan: {
      title: "أسبوع منظّم حول وقتك.", text: "اختر موادك وأوقات فراغك، وسيُعدّ المخطط الذكي مسودة لأسبوعك. لا يُحفظ شيء قبل موافقتك.",
      head: "أسبوعك", make: "رتّب أسبوعي", wait: "يجري توزيع موادك على أوقات فراغك…", done: "هذه مسودة. راجعها وعدّلها قبل الحفظ.",
      rows: [["الأربعاء", "الكيمياء"], ["الخميس", "الفيزياء"], ["الخميس", "الإنجليزية"], ["الجمعة", "الرياضيات"]],
    },
    chat: {
      title: "اطلب بكلماتك.", text: "يفهم رفيق الدراسة كلامك، ويرتّب معك المهام والتذكيرات والمواعيد.",
      request: "ذكّرني بمراجعة الكيمياء غدًا الساعة 6 مساءً.", offer: "سأضيف تذكيرًا بمراجعة الكيمياء غدًا الساعة 6:00 مساءً.",
      added: "تمت الإضافة. سأذكّرك غدًا الساعة 6:00 مساءً.", refused: "حسنًا، لم أُضف شيئًا.", yes: "إضافة", no: "إلغاء", again: "جرّب مرة أخرى",
    },
    progress: {
      title: "تابع تقدّمك.", text: "وقتك كل يوم، وإنجازاتك التي تتحوّل من قطرات إلى بلورات.", note: "أرقام توضيحية.",
      days: ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"], badges: ["أول تركيز", "خمس جلسات", "ساعة تركيز", "عشر مهام", "خبير المادة"],
    },
    end: ["ابدأ أول 25 دقيقة.", "أنشئ حسابك، واختر موادك وهدفك اليومي، ثم ابدأ."],
    tag: "تخطيط وتركيز وتقدّم. في مكان واحد.",
    more: "روابط إضافية", features: "المميزات", how: "كيفية البدء", signup: "إنشاء حساب", privacy: "سياسة الخصوصية", terms: "شروط الاستخدام",
  },
} as const;

export type LandingCopy = (typeof landingCopy)["en" | "ar"];
