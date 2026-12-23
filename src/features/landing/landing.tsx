import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { cookies, headers } from "next/headers";
import { getIdentity } from "@/features/auth/session";
import { TimerDemo, TaskDemo, CityDemo, CompanionDemo, Reveal } from "./demos";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { phase2 } from "@/features/i18n/phase2";
import { LandingControls } from "./controls";
import styles from "./landing.module.css";
import { phase4 } from "@/features/i18n/phase4";

export async function Landing() {
  const savedLocale = (await cookies()).get("focusly-locale")?.value;
  const preferred = (await headers()).get("accept-language")?.split(",")[0]?.trim().toLowerCase();
  const locale = savedLocale === "ar" || savedLocale === "en" ? savedLocale : preferred?.startsWith("ar") ? "ar" : "en";
  const identity = await getIdentity();
  const t = phase2[locale];
  const p = phase4[locale];
  const ar = locale === "ar";
  return (
    <div className={styles.page} lang={locale} dir={ar ? "rtl" : "ltr"}>
      <a className="skip-link" href="#main">{ar ? "انتقل إلى المحتوى" : "Skip to content"}</a>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} dir="ltr" aria-label="Focusly"><Logo wordmark size={32} /></Link>
        <nav aria-label={ar ? "التنقل الرئيسي" : "Main navigation"}>
          <a href="#features">{ar ? "المميزات" : "Features"}</a><a href="#how-it-works">{ar ? "كيفية البدء" : "How it works"}</a>
          <LandingControls ar={ar} />
          {identity.kind === "authenticated" ? <Link href="/app">{ar ? "لوحة التحكم" : "Go to Dashboard"}</Link> : <><Link href="/login">{ar ? "دخول" : "Log in"}</Link><ButtonLink href="/signup">{ar ? "ابدأ الآن" : "Get started"}</ButtonLink></>}
        </nav>
      </header>
      <main id="main" className="landing-page"><Reveal>
        <div className="landing-hero">
          <section className="landing-introduction">
            <p className="eyebrow">{t.built}</p>
            <h1>{ar ? "دراستك منظّمة." : "Your study life."}<br /><span className="muted">{ar ? "تركيزك أعلى." : "Beautifully organized."}</span></h1>
            <p className="muted landing-description">{ar ? "نظّم مهامك، وخطّط لأسبوعك، وحقّق أهدافك الدراسية في مكان واحد." : "Plan smarter, stay focused, and turn your study goals into real progress — all in one place."}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/signup" className="min-h-12 px-7">{ar ? "ابدأ مجانًا" : "Get Started Free"}</ButtonLink>
              <a href="#features" className="inline-flex min-h-12 items-center px-6 underline underline-offset-4">{ar ? "اكتشف المميزات" : "Explore features"}</a>
            </div>
          </section>
          <figure className="product-collage" aria-label={t.previewLabel}>
            <Card variant="floating" className="preview-focus">
              <p className="eyebrow">{ar ? "جرّب مؤقت التركيز" : "TRY THE FOCUS TIMER"}</p>
              <p className="muted text-sm">{t.subjectNames.Mathematics}</p>
              <TimerDemo ar={ar} />
            </Card>
            <Card variant="floating" className="preview-tasks">
              <p className="mb-2 text-sm font-medium">{ar ? "جرّب مهمة من مهامك" : "TRY A DAILY TASK"}</p>
              <TaskDemo ar={ar} />
              <div className="preview-task"><span aria-hidden="true">○</span><span>{ar ? "قراءة الفصل التالي" : "Read the next chapter"}</span></div>
            </Card>
            <Card variant="accent" className="preview-goal">
              <p className="eyebrow">{p.goal}</p>
              <p className="preview-duration display-type"><bdi>{ar ? "1س 45د" : "1h 45m"}</bdi></p>
              <p>{ar ? "من هدف 3 ساعات" : "of a 3 hour goal"}</p>
              <div className="preview-track" aria-hidden="true"><span /></div>
              <p className="mt-5 text-sm">{t.intentText}</p>
            </Card>
            <figcaption className="muted">{ar ? "لمحة توضيحية عن مساحة دراستك" : "An illustrative look at your study space"}</figcaption>
          </figure>
        </div>
        <section id="features" className={styles.section} aria-labelledby="features-title">
          <p className="eyebrow">{ar ? "تنقّل أقل. دراسة أكثر." : "Less switching. More studying."}</p>
          <h2 id="features-title">{ar ? "كل ما تحتاج إليه ليوم أكثر تركيزًا." : "Everything for a more focused day."}</h2>
          <div className={styles.features}>{[
            ["Smart Study Planning", "تخطيط ذكي للدراسة", "Organize your week yourself or draft a schedule with AI Weekly Planner. Review before saving.", "رتّب أسبوعك بنفسك أو أنشئ مسودة بمخطط الأسبوع الذكي. راجعها قبل الحفظ."],
            ["Tasks & Calendar", "المهام والتقويم", "Keep daily tasks, deadlines, and study sessions in one clear view.", "اجعل مهامك ومواعيد التسليم وجلسات الدراسة واضحة أمامك."],
            ["Focus Timer", "مؤقت التركيز", "Use Pomodoro or Open Study, take a break, and return with a clear head.", "استخدم بومودورو أو الدراسة المفتوحة، وخذ استراحة، ثم عد بذهن صافٍ."],
            ["AI Study Companion", "رفيق الدراسة الذكي", "Organize tasks, reminders, schedules, and goals through a natural conversation.", "نظّم المهام والتذكيرات والمواعيد والأهداف بكلمات طبيعية مع رفيقك."],
            ["Goals & Progress", "الأهداف والتقدّم", "Set a daily goal and see your focus time and study patterns in Statistics.", "حدّد هدفك اليومي وتابع وقت تركيزك وعادات دراستك في الإحصائيات."],
            ["Challenges & Your City", "التحديات ومدينتك", "Take on challenges, unlock achievements, and grow your city through study progress.", "شارك في التحديات، وافتح الإنجازات، وشاهد مدينتك تتوسّع مع تقدّمك."]
          ].map(([en, arabic, body, arabicBody], i) => <article key={en}><span className={styles.number}>0{i + 1}</span><h3>{ar ? arabic : en}</h3><p>{ar ? arabicBody : body}</p></article>)}</div>
          <div className={styles.cityShowcase}>
            <div><p className="eyebrow">{ar ? "جرّب مراحل المدينة" : "EXPLORE THE CITY"}</p><h3>{ar ? "ادرس ← تقدّم ← ابنِ مدينتك" : "Study → Progress → Build your city"}</h3></div>
            <CityDemo ar={ar} />
          </div>
        </section>
        <section id="how-it-works" className={styles.section} aria-labelledby="steps-title">
          <p className="eyebrow">{ar ? "على طريقتك" : "Make it yours"}</p><h2 id="steps-title">{ar ? "بداية جديدة في ثلاث خطوات." : "A fresh start in three steps."}</h2>
          <ol className={styles.steps}>{[
            ["Create your account", "أنشئ حسابك", "Sign up with email and password, then confirm your email.", "سجّل بالبريد الإلكتروني وكلمة المرور، ثم أكّد بريدك."],
            ["Find your rhythm", "اختر ما يناسبك", "Choose subjects, study preferences, daily goals, and your favorite theme.", "اختر موادك وتفضيلاتك وهدفك اليومي والمظهر الذي تفضّله."],
            ["Start organizing", "رتّب يومك", "Plan tasks, settle into a focus session, and follow your progress.", "خطّط لمهامك، وابدأ جلسة تركيز، وتابع تقدّمك."]
          ].map(([en, arabic, body, arabicBody], i) => <li key={en}><span className={styles.number}>0{i + 1}</span><h3>{ar ? arabic : en}</h3><p>{ar ? arabicBody : body}</p></li>)}</ol>
        </section>
        <section className={styles.companion} aria-labelledby="companion-title">
          <div><p className="eyebrow">{ar ? "تعرّف على رفيق الدراسة" : "Meet your Study Companion"}</p><h2 id="companion-title">{ar ? "مساعدة بسيطة، في وقتها." : "A little help, right when you need it."}</h2><p>{ar ? "حوّل فكرتك إلى خطوة مرتّبة. يساعدك رفيقك في المهام والتذكيرات والخطط والأهداف داخل Focusly." : "Turn a thought into an organized next step. Your Companion helps with tasks, reminders, plans, and goals across Focusly."}</p></div>
          <CompanionDemo ar={ar}><figure className={styles.chat}><figcaption>{ar ? "جرّب المحادثة التوضيحية" : "TRY THE ILLUSTRATIVE CONVERSATION"}</figcaption>
            <p className={styles.student}>{ar ? "انقل جلسة البرمجة المقررة غدًا إلى الساعة 7 مساءً." : "Move tomorrow’s programming session to 7 PM."}</p>
            <p>{ar ? "حسنًا، لنتأكد أولًا من أن الوقت متاح." : "Sure 👌 Let’s check that the time is free."}</p>
            <p className={styles.student}>{ar ? "واجعل هدفي اليومي 90 دقيقة." : "And set my daily goal to 90 minutes."}</p>
          </figure></CompanionDemo>
        </section>
        <section className={styles.final}><h2>{ar ? "نظّم دراستك من اليوم" : "Ready to make studying feel easier?"}</h2><p>{ar ? "ابدأ بخطوة بسيطة، واجعل كل يوم أقرب إلى هدفك." : "Build better study habits, one focused day at a time."}</p><ButtonLink href="/signup">{ar ? "ابدأ مع Focusly" : "Start Using Focusly"}</ButtonLink></section>
      </Reveal></main>
      <footer className={styles.footer}><div><span className={styles.brand} dir="ltr">focusly.</span><p>{ar ? "تخطيط وتركيز وتقدّم. في مكان واحد." : "Study planning, focus, and progress. Together."}</p></div><nav aria-label={ar ? "روابط إضافية" : "Footer"}><Link href="/login">{ar ? "تسجيل الدخول" : "Log in"}</Link><Link href="/signup">{ar ? "إنشاء حساب" : "Create account"}</Link><Link href="/privacy">{ar ? "سياسة الخصوصية" : "Privacy"}</Link><Link href="/terms">{ar ? "شروط الاستخدام" : "Terms"}</Link></nav></footer>
    </div>
  );
}
