/**
 * Privacy and terms text. Every statement about data must match the code and database; change the text when they change.
 * DRAFT: not yet approved by the owner.
 */
export const CONTACT_EMAIL = "focusly12@gmail.com";
export type LegalLocale = "ar" | "en";

/** Shown next to every place where the student types text that can be sent to the AI. */
export const AI_NOTICE: Record<LegalLocale, string> = {
  ar: "لا تكتب معلومات شخصية أو حساسة. قد يُرسَل ما تكتبه إلى خدمة ذكاء اصطناعي من Google.",
  en: "Do not enter personal or sensitive information. What you type may be sent to a Google AI service.",
};
/** The required sign-up confirmation (also enforced by the server action). */
export const AGE_CONSENT: Record<LegalLocale, string> = {
  ar: "عمري 13 عامًا أو أكثر، وإذا كنت دون 18 عامًا فلديّ موافقة وليّ أمري.",
  en: "I am 13 or older, and if I am under 18 I have my parent's or guardian's consent.",
};
export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };
export type LegalDocument = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const privacy: Record<LegalLocale, LegalDocument> = {
  ar: {
    title: "سياسة الخصوصية",
    updated: "آخر تحديث: 24 ديسمبر 2026",
    intro: "Focusly موقع لتنظيم الدراسة. تشرح هذه الصفحة بلغة بسيطة ما البيانات التي نحفظها عنك، وفيمَ نستخدمها، ومن يطّلع عليها.",
    sections: [
      { title: "بيانات حسابك", items: [
        "الاسم والبريد الإلكتروني اللذان تسجّل بهما.",
        "إذا دخلت بـ Google: نستلم من Google اسمك وبريدك الإلكتروني ورابط صورتك.",
        "وقت تأكيدك لعمرك ولموافقة وليّ أمرك.",
        "كلمة المرور: يتولاها نظام الدخول في Supabase وتُخزَّن مشفّرة، ونحن لا نراها.",
        "بيانات دراستك التي تُدخلها: المرحلة والسنة ونظام التعليم والشعبة والتخصص.",
        "إعداداتك: اللغة، والشكل، واللون، ومدد التركيز والاستراحة، وهدفك اليومي، والمنطقة الزمنية.",
      ] },
      { title: "المحتوى الذي تكتبه", items: [
        "المواد والمهام (العنوان والملاحظات والمواعيد والأولوية).",
        "المخطط والجدول الدراسي (العناوين والمواعيد والملاحظات).",
        "التذكيرات، وملاحظاتك بعد جلسات الدراسة، واسم المساعد وإعداداته.",
        "الخطط الأسبوعية التي تحفظها، والتقارير الأسبوعية التي تطلبها.",
      ] },
      { title: "نشاطك في الدراسة", items: [
        "جلسات التركيز: وقت البداية والنهاية والمدة، والمادة أو المهمة المرتبطة.",
        "التقدم: نقاط XP والعملات والإنجازات والتحديات ومدينتك، وسلسلة الأيام.",
        "عدد طلبات خصائص الذكاء الاصطناعي في اليوم (دون محتواها)، لمنع إساءة الاستخدام. نحتفظ بالعدد لمدة تصل إلى 30 يومًا.",
      ] },
      { title: "الإشعارات", paragraphs: [
        "إذا فعّلت الإشعارات، فإننا نحفظ العنوان الذي يعطيه لنا متصفحك لنرسل إليه الإشعار، ومفاتيح التشفير الخاصة به، ونوع المتصفح. ويمرّ الإشعار نفسه عبر خدمة الإشعارات الخاصة بمتصفحك (مثل خدمات Google أو Apple أو Mozilla). يمكنك إيقاف الإشعارات من إعدادات المتصفح في أي وقت.",
      ] },
      { title: "المساعد الذكي والمخطط الذكي (Google Gemini)", paragraphs: [
        "يستخدم المساعد الذكي والمخطط الأسبوعي الذكي Gemini من Google. الأوامر البسيطة يفهمها الموقع نفسه دون Google، لكن عندما يحتاج الطلب إلى الذكاء الاصطناعي نرسل إلى Google ما يلي:",
      ], items: [
        "في المساعد: رسالتك، وآخر 4 رسائل في المحادثة، وعناوين ما يصل إلى 16 مهمة (مع يومها وحالتها واسم مادتها)، وعناوين ومواعيد جلسات المخطط والحصص القريبة، وعناوين ما يصل إلى 6 تذكيرات، وأسماء ما يصل إلى 18 مادة، وهدفك اليومي، والتاريخ والوقت والمنطقة الزمنية واللغة.",
        "في المخطط الأسبوعي: إجاباتك في خطوات الإعداد (المطلوب في كل مادة، والمتأخرات، والامتحانات، والمواعيد الثابتة وملاحظاتها، والأيام والأوقات المتاحة)، وأسماء موادك، والأوقات المشغولة في مخططك، وأي تعديل تطلبه على الخطة.",
        "لا نضيف اسمك ولا بريدك الإلكتروني إلى الطلب. لكن أي شيء تكتبه بنفسك في الرسالة أو العناوين أو الملاحظات قد يُرسَل.",
        "مهم: نحن نستخدم الخطة المجانية من Gemini، وفيها يمكن لـ Google استخدام المحتوى المرسل وردوده في تحسين خدماتها، وقد يراجعه موظفون من Google. لذلك لا تكتب معلومات خاصة أو حساسة في المساعد أو المخطط.",
        "لا نحفظ محادثة المساعد في قاعدة البيانات.",
      ] },
      { title: "التقرير الأسبوعي", paragraphs: [
        "يُعدّ التقرير من أرقام دراستك (الدقائق والجلسات والمهام وتوزيعها على المواد) ويُحفظ في حسابك.",
      ] },
      { title: "ملفات تعريف الارتباط (الكوكيز) والتخزين في المتصفح", paragraphs: [
        "نستخدم ملفات كوكيز ضرورية لتبقى داخل حسابك، وملفات كوكيز لحفظ اللغة والشكل واللون وتقليل الحركة (لمدة سنة). ونخزّن أشياء بسيطة مؤقتة في المتصفح من أجل رسائل الاحتفال بالإنجازات. ويُحفظ اختيارك لعرض المدينة (2D أو 3D) في المتصفح على جهازك. لا نستخدم إعلانات ولا أدوات تتبع.",
      ] },
      { title: "من يعالج البيانات معنا", items: [
        "Supabase: قاعدة البيانات ونظام الدخول (الخوادم في فرانكفورت، ألمانيا).",
        "Vercel: استضافة الموقع (تعمل شيفرة الخادم في فرانكفورت)، وتسجّل بيانات تقنية للطلبات مثل عنوان IP ونوع المتصفح.",
        "Google (Gmail SMTP): إرسال رسائل تأكيد الحساب واستعادة كلمة المرور.",
        "Google (Gemini): خصائص الذكاء الاصطناعي المذكورة أعلاه.",
        "Google (تسجيل الدخول): إذا اخترت الدخول بـ Google.",
      ] },
      { title: "من يمكنه الاطلاع على بياناتك", paragraphs: [
        "يرى كل مستخدم بياناته فقط. ولصاحب الموقع إمكانية الوصول إلى قاعدة البيانات من أجل تشغيلها وإصلاح المشكلات. لا نبيع بياناتك لأحد.",
        "الاتصال بالموقع مشفّر (HTTPS). ولا يوجد نظام على الإنترنت مضمون الأمان بنسبة 100%.",
      ] },
      { title: "النسخ الاحتياطية ومدة الحفظ", paragraphs: [
        "نحتفظ ببياناتك ما دام حسابك موجودًا. ونأخذ نسخًا احتياطية من قاعدة البيانات على جهاز خاص بصاحب الموقع، مرتين في الأسبوع، ونحتفظ بآخر 14 نسخة. وهذا يعني أنه بعد حذف حسابك قد تبقى بياناتك في النسخ القديمة نحو 8 أسابيع إلى أن تُستبدل.",
      ] },
      { title: "نسخة من بياناتك أو حذفها", paragraphs: [
        `أرسل رسالة إلكترونية إلى ${CONTACT_EMAIL} من البريد الإلكتروني نفسه المسجّل به حسابك، واكتب أنك تريد نسخة من بياناتك أو حذف حسابك. لا يوجد زر لذلك داخل الموقع حاليًا، لذا يُنفَّذ الطلب يدويًا، ونحاول الرد خلال 30 يومًا.`,
        "يؤدي حذف الحساب إلى حذف الحساب وبياناته من قاعدة البيانات ولا يمكن استرجاعه. وتُستبدل النسخ الاحتياطية مع الوقت كما هو موضح أعلاه.",
      ] },
      { title: "إذا كان عمرك أقل من 18 عامًا", paragraphs: [
        "إذا كان عمرك أقل من 13 عامًا، فلا تنشئ حسابًا. وإذا كان عمرك من 13 إلى 17 عامًا، فيجب أن يقرأ وليّ أمرك هذه الصفحة ويوافق قبل أن تستخدم الموقع. وإذا أراد وليّ أمر حذف حساب ابنه أو ابنته، فليراسلنا على البريد الإلكتروني المذكور أعلاه.",
        "عند التسجيل (أو أول دخول بـ Google) نطلب منك تأكيد عمرك وموافقة وليّ أمرك إذا كنت دون 18 عامًا. ولا نتحقق من ذلك بأنفسنا.",
      ] },
      { title: "التغييرات والتواصل", paragraphs: [
        `إذا غيّرنا شيئًا في هذه الصفحة، فسنحدّث التاريخ المذكور أعلاه. لأي سؤال: ${CONTACT_EMAIL}.`,
      ] },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated: 24 December 2026",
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
    updated: "آخر تحديث: 24 ديسمبر 2026",
    intro: "باستخدامك Focusly فإنك توافق على هذه الشروط. إذا كنت لا توافق، فلا تستخدم الموقع.",
    sections: [
      { title: "الخدمة", paragraphs: [
        "Focusly أداة مجانية لتنظيم الدراسة: مهام ومخطط ومؤقت تركيز وإحصائيات ومساعد ذكي. وهو مشروع مستقل، وقد نغيّر خصائص فيه أو نوقفها.",
      ] },
      { title: "حسابك", items: [
        "يجب أن تنشئ حسابًا ببريد إلكتروني صحيح يخصّك.",
        "أنت مسؤول عن كلمة المرور وعمّا يحدث من حسابك.",
        "يجب أن يكون عمرك 13 عامًا أو أكثر، وإذا كنت دون 18 عامًا فيجب أن تحصل على موافقة وليّ أمرك. التفاصيل في سياسة الخصوصية.",
      ] },
      { title: "استخدام مقبول", items: [
        "لا تحاول الوصول إلى بيانات غيرك أو تعطيل الموقع.",
        "لا تستخدم برامج نصية (سكربتات) أو طلبات كثيرة بشكل آلي، خصوصًا على خصائص الذكاء الاصطناعي.",
        "لا تكتب محتوى مخالفًا للقانون أو مؤذيًا.",
        "يمكننا إيقاف أي حساب يخالف هذه الشروط.",
      ] },
      { title: "الذكاء الاصطناعي", paragraphs: [
        "قد تكون ردود الذكاء الاصطناعي وخططه خاطئة أو ناقصة. راجعها قبل الاعتماد عليها، خصوصًا مواعيد الامتحانات والتسليم. وقد لا تكون هذه الخصائص متاحة في بعض الأوقات.",
      ] },
      { title: "محتواك", paragraphs: [
        "ما تكتبه ملك لك. وأنت تسمح لنا بتخزينه ومعالجته لنقدّم لك الخدمة، كما هو موضح في سياسة الخصوصية.",
      ] },
      { title: "النقاط والمكافآت", paragraphs: [
        "نقاط XP والعملات والإنجازات والمدينة للتشجيع فقط، وليست لها أي قيمة مالية، وقد نصحّحها أو نغيّر قواعدها.",
      ] },
      { title: "دون ضمانات", paragraphs: [
        "يُقدَّم الموقع كما هو. نحاول أن يعمل جيدًا وأن نحافظ على بياناتك، لكننا لا نضمن أن يعمل دون انقطاع أو أخطاء. احتفظ بنسخة من أي مواعيد مهمة.",
      ] },
      { title: "إنهاء الاستخدام والتواصل", paragraphs: [
        `يمكنك طلب حذف حسابك في أي وقت على ${CONTACT_EMAIL}. وإذا غيّرنا الشروط، فسنحدّث التاريخ المذكور أعلاه.`,
      ] },
    ],
  },
  en: {
    title: "Terms of use",
    updated: "Last updated: 24 December 2026",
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
