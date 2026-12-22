/**
 * Privacy and terms text. Every statement about data must match the code and database; change the text when they change.
 * DRAFT: not yet approved by the owner.
 */
export const CONTACT_EMAIL = "focusly12@gmail.com";
export type LegalLocale = "ar" | "en";

/** Shown next to every place where the student types text that can be sent to the AI. */
export const AI_NOTICE: Record<LegalLocale, string> = {
  ar: "ما تكتبش معلومات شخصية أو حساسة. اللي بتكتبه ممكن يتبعت لخدمة ذكاء اصطناعي من Google.",
  en: "Do not enter personal or sensitive information. What you type may be sent to a Google AI service.",
};
/** The required sign-up confirmation (also enforced by the server action). */
export const AGE_CONSENT: Record<LegalLocale, string> = {
  ar: "أنا عندي 13 سنة أو أكتر، ولو أقل من 18 فمعايا موافقة ولي أمري.",
  en: "I am 13 or older, and if I am under 18 I have my parent's or guardian's consent.",
};
export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };
export type LegalDocument = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const privacy: Record<LegalLocale, LegalDocument> = {
  ar: {
    title: "سياسة الخصوصية",
    updated: "آخر تحديث: 22 ديسمبر 2026",
    intro: "Focusly موقع لتنظيم المذاكرة. الصفحة دي بتشرح بكلام بسيط إيه البيانات اللي بنحفظها عنك، وبنستخدمها في إيه، ومين بيشوفها.",
    sections: [
      { title: "بيانات حسابك", items: [
        "الاسم والإيميل اللي بتسجل بيهم.",
        "لو دخلت بـ Google: بنستلم من Google اسمك وإيميلك ورابط صورتك.",
        "وقت ما أكدت سنك وموافقة ولي أمرك.",
        "كلمة السر: بيتعامل معاها نظام الدخول في Supabase وبتتخزن متشفرة، وإحنا ما بنشوفهاش.",
        "بيانات دراستك اللي بتدخلها: المرحلة والسنة ونظام التعليم والشعبة والتخصص.",
        "إعداداتك: اللغة، والشكل، واللون، ومدد التركيز والراحة، وهدفك اليومي، والمنطقة الزمنية.",
      ] },
      { title: "المحتوى اللي بتكتبه", items: [
        "المواد والمهام (العنوان والملاحظات والمواعيد والأولوية).",
        "المخطط والجدول الدراسي (العناوين والمواعيد والملاحظات).",
        "التذكيرات، وملاحظاتك بعد جلسات المذاكرة، واسم المساعد وإعداداته.",
        "الخطط الأسبوعية اللي بتحفظها، والتقارير الأسبوعية اللي بتطلبها.",
      ] },
      { title: "نشاطك في المذاكرة", items: [
        "جلسات التركيز: وقت البداية والنهاية والمدة، والمادة أو المهمة المرتبطة.",
        "التقدم: نقاط XP والعملات والإنجازات والتحديات ومدينتك، وسلسلة الأيام.",
        "عدد طلبات خصائص الذكاء الاصطناعي في اليوم (من غير محتواها)، علشان نمنع إساءة الاستخدام. بنحتفظ بالعدد لحد 30 يوم.",
      ] },
      { title: "الإشعارات", paragraphs: [
        "لو فعّلت الإشعارات، بنحفظ العنوان اللي متصفحك بيديه لنا علشان نبعت له الإشعار، ومفاتيح التشفير الخاصة بيه، ونوع المتصفح. الإشعار نفسه بيعدي على خدمة الإشعارات بتاعة متصفحك (زي خدمات Google أو Apple أو Mozilla). تقدر تقفل الإشعارات من إعدادات المتصفح في أي وقت.",
      ] },
      { title: "المساعد الذكي والمخطط الذكي (Google Gemini)", paragraphs: [
        "المساعد الذكي والمخطط الأسبوعي الذكي بيستخدموا Gemini من Google. الأوامر البسيطة بيفهمها الموقع نفسه من غير Google، لكن لما الطلب يحتاج الذكاء الاصطناعي بنبعت لـ Google الآتي:",
      ], items: [
        "في المساعد: رسالتك، وآخر 4 رسايل في المحادثة، وعناوين لحد 16 مهمة (بيومها وحالتها واسم مادتها)، وعناوين ومواعيد جلسات المخطط والحصص القريبة، وعناوين لحد 6 تذكيرات، وأسماء لحد 18 مادة، وهدفك اليومي، والتاريخ والوقت والمنطقة الزمنية واللغة.",
        "في المخطط الأسبوعي: إجاباتك في المعالج (المطلوب في كل مادة، والمتأخرات، والامتحانات، والمواعيد الثابتة وملاحظاتها، والأيام والأوقات المتاحة)، وأسماء موادك، والأوقات المشغولة في مخططك، وأي تعديل تطلبه على الخطة.",
        "ما بنضيفش اسمك ولا إيميلك للطلب. لكن أي حاجة تكتبها بنفسك في الرسالة أو العناوين أو الملاحظات ممكن تتبعت.",
        "مهم: إحنا بنستخدم الخطة المجانية من Gemini، وفيها Google ممكن تستخدم المحتوى المرسل وردوده في تحسين خدماتها، وممكن موظفين من Google يراجعوه. علشان كده ما تكتبش معلومات خاصة أو حساسة في المساعد أو المخطط.",
        "محادثة المساعد مش بنحفظها في قاعدة البيانات.",
      ] },
      { title: "التقرير الأسبوعي", paragraphs: [
        "التقرير بيتعمل من أرقام مذاكرتك (الدقايق والجلسات والمهام وتوزيعها على المواد) وبيتحفظ في حسابك.",
      ] },
      { title: "الكوكيز والتخزين في المتصفح", paragraphs: [
        "بنستخدم كوكيز ضرورية علشان تفضل داخل حسابك، وكوكيز لحفظ اللغة والشكل واللون وتقليل الحركة (لمدة سنة). وبنخزن حاجات بسيطة مؤقتة في المتصفح علشان رسايل الاحتفال بالإنجازات. واختيارك لعرض المدينة (2D أو 3D) بيتحفظ في المتصفح على جهازك. ما بنستخدمش إعلانات ولا أدوات تتبع.",
      ] },
      { title: "مين بيعالج البيانات معانا", items: [
        "Supabase: قاعدة البيانات ونظام الدخول (السيرفرات في فرانكفورت، ألمانيا).",
        "Vercel: استضافة الموقع (كود السيرفر بيشتغل في فرانكفورت)، وبيسجل بيانات تقنية للطلبات زي عنوان IP ونوع المتصفح.",
        "Google (Gmail SMTP): إرسال إيميلات تأكيد الحساب واستعادة كلمة السر.",
        "Google (Gemini): خصائص الذكاء الاصطناعي اللي فوق.",
        "Google (تسجيل الدخول): لو اخترت الدخول بـ Google.",
      ] },
      { title: "مين يقدر يشوف بياناتك", paragraphs: [
        "كل مستخدم يشوف بياناته بس. صاحب الموقع عنده وصول لقاعدة البيانات علشان تشغيلها وإصلاح المشاكل. ما بنبيعش بياناتك لحد.",
        "الاتصال بالموقع مشفر (HTTPS). ومفيش نظام على الإنترنت أمانه مضمون 100%.",
      ] },
      { title: "النسخ الاحتياطية ومدة الحفظ", paragraphs: [
        "بنحتفظ ببياناتك طول ما حسابك موجود. وبناخد نسخ احتياطية من قاعدة البيانات على جهاز خاص بصاحب الموقع، مرتين في الأسبوع، وبنحتفظ بآخر 14 نسخة. يعني بعد مسح حسابك ممكن بياناتك تفضل في النسخ القديمة لحوالي 8 أسابيع لحد ما تتبدل.",
      ] },
      { title: "نسخة من بياناتك أو مسحها", paragraphs: [
        `ابعت إيميل على ${CONTACT_EMAIL} من نفس الإيميل المسجل بيه حسابك، واكتب إنك عايز نسخة من بياناتك أو مسح حسابك. مفيش زرار لده جوه الموقع حاليًا، فالطلب بيتنفذ يدويًا، وبنحاول نرد خلال 30 يوم.`,
        "مسح الحساب بيمسح الحساب وبياناته من قاعدة البيانات ومش ممكن يرجع. النسخ الاحتياطية بتتبدل بالوقت زي ما اتشرح فوق.",
      ] },
      { title: "لو عندك أقل من 18 سنة", paragraphs: [
        "لو عندك أقل من 13 سنة، ما تعملش حساب. لو عندك من 13 لـ 17 سنة، لازم ولي أمرك يقرا الصفحة دي ويوافق قبل ما تستخدم الموقع. ولو ولي أمر عايز يمسح حساب ابنه أو بنته، يبعت لنا على الإيميل اللي فوق.",
        "وقت التسجيل (أو أول دخول بـ Google) بنطلب منك تأكد سنك وموافقة ولي أمرك لو أقل من 18. ما بنتحققش من ده بنفسنا.",
      ] },
      { title: "التغييرات والتواصل", paragraphs: [
        `لو غيرنا في الصفحة دي هنحدّث التاريخ اللي فوق. لأي سؤال: ${CONTACT_EMAIL}.`,
      ] },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated: 22 December 2026",
    intro: "Focusly is a study planning website. This page explains in plain words what we store about you, why, and who processes it.",
    sections: [
      { title: "Your account", items: [
        "The name and email you sign up with.",
        "If you sign in with Google: Google gives us your name, email and a link to your picture.",
        "The time you confirmed your age and your guardian's consent.",
        "Your password: handled by Supabase's sign-in system and stored hashed. We never see it.",
        "Study details you enter: stage, year, education system, branch, track and specialisation.",
        "Your settings: language, theme, accent colour, focus and break lengths, daily goal and time zone.",
      ] },
      { title: "Content you write", items: [
        "Subjects and tasks (title, notes, dates, priority).",
        "Planner and study schedule (titles, times, notes).",
        "Reminders, notes you add after study sessions, and the companion's name and settings.",
        "Weekly plans you save and weekly reports you ask for.",
      ] },
      { title: "Your study activity", items: [
        "Focus sessions: start, end and length, and the linked subject or task.",
        "Progress: XP, coins, achievements, challenges, your city and your streak.",
        "How many AI requests you make each day (not their content), to prevent abuse. We keep these counts for up to 30 days.",
      ] },
      { title: "Notifications", paragraphs: [
        "If you turn notifications on, we store the address your browser gives us to deliver them, its encryption keys and your browser type. Notifications pass through your browser's push service (for example Google, Apple or Mozilla). You can turn them off in your browser settings at any time.",
      ] },
      { title: "AI companion and AI planner (Google Gemini)", paragraphs: [
        "The companion and the AI weekly planner use Google's Gemini. Simple commands are understood by the website itself; when a request needs AI, we send Google the following:",
      ], items: [
        "Companion: your message, the last 4 messages of the chat, up to 16 task titles (with day, status and subject name), titles and times of nearby planner blocks and lessons, up to 6 reminder titles, up to 18 subject names, your daily goal, the date, time, time zone and language.",
        "Weekly planner: your wizard answers (workload per subject, backlog, exams, fixed events and their notes, available days and times), your subject names, the busy times in your planner and any change you ask for.",
        "We do not add your name or email to these requests. Anything you write yourself in a message, title or note can be sent.",
        "Important: we use the free Gemini tier, where Google may use what is sent and the replies to improve its services, and people at Google may review it. Do not put private or sensitive information in the companion or planner.",
        "We do not store the companion chat in our database.",
      ] },
      { title: "Weekly report", paragraphs: [
        "The report is built from your study numbers (minutes, sessions, tasks and their split by subject) and saved in your account.",
      ] },
      { title: "Cookies and browser storage", paragraphs: [
        "We use essential cookies to keep you signed in, and cookies that remember language, theme, accent and reduced motion (for one year). Small temporary items are kept in the browser for celebration messages. Your choice of the 2D or 3D city view is saved in the browser on your device. We use no advertising or tracking tools.",
      ] },
      { title: "Who processes data for us", items: [
        "Supabase: database and sign-in (servers in Frankfurt, Germany).",
        "Vercel: website hosting (server code runs in Frankfurt). It logs technical request data such as IP address and browser type.",
        "Google (Gmail SMTP): sends account confirmation and password reset emails.",
        "Google (Gemini): the AI features above.",
        "Google (sign-in): if you choose to sign in with Google.",
      ] },
      { title: "Who can see your data", paragraphs: [
        "Each user sees only their own data. The website owner can access the database to run it and fix problems. We do not sell your data.",
        "Traffic is encrypted (HTTPS). No online system can be guaranteed to be 100% secure.",
      ] },
      { title: "Backups and retention", paragraphs: [
        "We keep your data while your account exists. We back up the database to the owner's own computer twice a week and keep the last 14 copies, so after your account is deleted your data can remain in older backups for about 8 weeks until they are replaced.",
      ] },
      { title: "Getting a copy or deleting your data", paragraphs: [
        `Email ${CONTACT_EMAIL} from the address on your account and say whether you want a copy of your data or your account deleted. There is no button for this in the app yet, so we do it by hand and try to reply within 30 days.`,
        "Deleting your account removes it and its data from the database and cannot be undone. Backups are replaced over time as described above.",
      ] },
      { title: "If you are under 18", paragraphs: [
        "If you are under 13, do not create an account. If you are 13 to 17, a parent or guardian must read this page and agree before you use the site. A parent or guardian can ask us to delete a child's account at the email above.",
        "When you sign up (or first sign in with Google) we ask you to confirm your age, and your guardian's consent if you are under 18. We do not verify this ourselves.",
      ] },
      { title: "Changes and contact", paragraphs: [
        `If we change this page we will update the date above. Questions: ${CONTACT_EMAIL}.`,
      ] },
    ],
  },
};

export const terms: Record<LegalLocale, LegalDocument> = {
  ar: {
    title: "شروط الاستخدام",
    updated: "آخر تحديث: 21 ديسمبر 2026",
    intro: "باستخدامك Focusly إنت موافق على الشروط دي. لو مش موافق، ما تستخدمش الموقع.",
    sections: [
      { title: "الخدمة", paragraphs: [
        "Focusly أداة مجانية لتنظيم المذاكرة: مهام ومخطط ومؤقت تركيز وإحصائيات ومساعد ذكي. هو مشروع مستقل، وممكن نغير خصائص أو نوقفها.",
      ] },
      { title: "حسابك", items: [
        "لازم تعمل حساب بإيميل صحيح بتاعك.",
        "إنت مسؤول عن كلمة السر وعن اللي بيحصل من حسابك.",
        "لازم يكون عندك 13 سنة أو أكتر، ولو أقل من 18 لازم موافقة ولي أمرك. التفاصيل في سياسة الخصوصية.",
      ] },
      { title: "استخدام مقبول", items: [
        "ما تحاولش توصل لبيانات غيرك أو تعطل الموقع.",
        "ما تستخدمش سكربتات أو طلبات كتير بشكل آلي، خصوصًا على خصائص الذكاء الاصطناعي.",
        "ما تكتبش محتوى مخالف للقانون أو مؤذي.",
        "ممكن نوقف حساب بيخالف الشروط دي.",
      ] },
      { title: "الذكاء الاصطناعي", paragraphs: [
        "ردود وخطط الذكاء الاصطناعي ممكن تكون غلط أو ناقصة. راجعها قبل ما تعتمد عليها، خصوصًا مواعيد الامتحانات والتسليم. والخصائص دي ممكن ما تكونش متاحة في بعض الأوقات.",
      ] },
      { title: "محتواك", paragraphs: [
        "اللي بتكتبه ملكك. إنت بتسمح لنا نخزنه ونعالجه علشان نقدم لك الخدمة، زي ما في سياسة الخصوصية.",
      ] },
      { title: "النقاط والمكافآت", paragraphs: [
        "نقاط XP والعملات والإنجازات والمدينة للتشجيع بس، وملهاش أي قيمة مالية، وممكن نصححها أو نغير قواعدها.",
      ] },
      { title: "من غير ضمانات", paragraphs: [
        "الموقع بيتقدم زي ما هو. بنحاول يشتغل كويس ونحافظ على بياناتك، لكن ما بنضمنش إنه هيشتغل من غير انقطاع أو أخطاء. خلي عندك نسخة من أي مواعيد مهمة.",
      ] },
      { title: "إنهاء الاستخدام والتواصل", paragraphs: [
        `تقدر تطلب مسح حسابك في أي وقت على ${CONTACT_EMAIL}. ولو غيرنا الشروط هنحدّث التاريخ اللي فوق.`,
      ] },
    ],
  },
  en: {
    title: "Terms of use",
    updated: "Last updated: 21 December 2026",
    intro: "By using Focusly you agree to these terms. If you do not agree, do not use the site.",
    sections: [
      { title: "The service", paragraphs: [
        "Focusly is a free study planning tool: tasks, planner, focus timer, statistics and an AI companion. It is an independent project and features may change or stop.",
      ] },
      { title: "Your account", items: [
        "You need an account with a real email address of your own.",
        "You are responsible for your password and for what happens through your account.",
        "You must be 13 or older, and if you are under 18 you need a parent's or guardian's consent. See the privacy policy.",
      ] },
      { title: "Acceptable use", items: [
        "Do not try to reach other people's data or disrupt the site.",
        "Do not use scripts or automated bulk requests, especially against the AI features.",
        "Do not add unlawful or harmful content.",
        "We may suspend an account that breaks these terms.",
      ] },
      { title: "Artificial intelligence", paragraphs: [
        "AI replies and plans can be wrong or incomplete. Check them before relying on them, especially exam and deadline dates. These features may be unavailable at times.",
      ] },
      { title: "Your content", paragraphs: [
        "What you write is yours. You allow us to store and process it to provide the service, as described in the privacy policy.",
      ] },
      { title: "Points and rewards", paragraphs: [
        "XP, coins, achievements and the city are for motivation only. They have no money value and we may correct them or change their rules.",
      ] },
      { title: "No warranties", paragraphs: [
        "The site is provided as it is. We try to keep it working and your data safe, but we do not promise it will be free of interruptions or errors. Keep your own record of important dates.",
      ] },
      { title: "Ending and contact", paragraphs: [
        `You can ask us to delete your account at any time at ${CONTACT_EMAIL}. If we change these terms we will update the date above.`,
      ] },
    ],
  },
};
