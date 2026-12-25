import { cookies, headers } from "next/headers";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { getIdentity } from "@/features/auth/session";
import { cityV2Live } from "@/features/city3d/flag";
import { landingCopy } from "@/features/i18n/landing";
import { LiquidBadge } from "@/features/liquid/badge";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import { LandingLanguage, LandingLight } from "./controls";
import { CompanionDemo, PlannerDemo, Reveal } from "./demos";
import { EndStage } from "./end-stage";
import { FocusRun } from "./focus-run";
import styles from "./landing.module.css";

const WEEK = [62, 88, 40, 74, 96, 52, 30], BADGES = [100, 102, 103, 70, 45];

/** The same picture for both layouts: wide screens and phones each get their own crop. */
const City = () => <picture>
  <source media="(min-aspect-ratio: 95/100)" srcSet="/landing/city-wide.webp" width={1500} height={940} />
  {/* A static file already at its final size: the image optimizer would only add a request. */}
  <img src="/landing/city-tall.webp" width={700} height={1240} alt="" loading="lazy" decoding="async" />
</picture>;

export async function Landing() {
  const savedLocale = (await cookies()).get("focusly-locale")?.value;
  const preferred = (await headers()).get("accept-language")?.split(",")[0]?.trim().toLowerCase();
  const locale = savedLocale === "ar" || savedLocale === "en" ? savedLocale : preferred?.startsWith("ar") ? "ar" : "en";
  const member = (await getIdentity()).kind === "authenticated";
  const city = cityV2Live(); // the page never promises a city the app does not have yet
  const t = landingCopy[locale], ar = locale === "ar";
  const main = member ? { href: "/app", text: t.dashboard } : { href: "/signup", text: t.start };
  return (
    <div className={styles.page} lang={locale} dir={ar ? "rtl" : "ltr"} data-landing="">
      <a className="skip-link" href="#main">{t.skip}</a>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} dir="ltr" aria-label="Focusly"><Logo wordmark size={34} /></Link>
        <nav aria-label={t.navigation}>
          <LandingLanguage ar={ar} />
          {member ? <Link className="lq-b lq-p lq-s" href="/app">{t.dashboard}</Link> : <span className={styles.swap}>
            <Link className="lq-b lq-s" href="/login" data-login="">{t.login}</Link>
            <Link className="lq-b lq-p lq-s" href="/signup" data-start="">{t.start}</Link>
          </span>}
        </nav>
      </header>
      <main id="main">
        <FocusRun city={city} rtl={ar} className={styles.run!}>
          {city && <div className={styles.city} data-city="" aria-hidden="true"><City /><b data-ring="" /><em data-tip="">{t.floor}</em></div>}
          <div className={styles.pin}><div className={styles.screen} data-screen="">
            <LiquidStage className={styles.drop!} level={0.56} satellites data-run-stage="">
              <div dir="ltr" className={styles.clock} data-liquid-clock="" data-run-clock="" aria-hidden="true"><span>25:00</span><span>25:00</span></div>
            </LiquidStage>
            <div className={`${styles.step} ${styles.hero}`} data-step="0">
              <h1><span>{t.first}</span> <span>{t.second}</span></h1>
              <p>{t.intro}</p>
              <div className={styles.actions}>
                <Link className="lq-b lq-p" href={main.href}>{main.text}</Link>
                {!member && <Link className={`lq-b ${styles.second}`} href="/login">{t.login}</Link>}
                <Link className={styles.trial} href={`/demo?lang=${locale}`} prefetch={false}>{t.trial}</Link>
              </div>
            </div>
            {t.steps.map(([title, text], i) => <div className={styles.step} data-step={i + 1} key={title}>
              <span className={styles.still}><LiquidBadge percent={[0, 50, 100][i]!} size={210} /></span>
              <h2>{title}</h2><p>{text}</p>
            </div>)}
            {city && <div className={`${styles.step} ${styles.built}`} data-step="4">
              <span className={styles.still}><City /></span>
              <h2>{t.city[0]}</h2><p>{t.city[1]}</p>
            </div>}
            <div className={styles.hint} data-hint="" aria-hidden="true"><span>{t.hint}</span><i /></div>
          </div></div>
        </FocusRun>
        <Reveal>
          <section id="features" className={`${styles.section} ${styles.split}`} aria-labelledby="plan-title">
            <div className={styles.text}><h2 id="plan-title">{t.plan.title}</h2><p>{t.plan.text}</p></div>
            <PlannerDemo t={t.plan} />
          </section>
          <section className={`${styles.section} ${styles.chat}`} aria-labelledby="chat-title">
            <div className={styles.face} data-liquid-face="page" aria-hidden="true" />
            <h2 id="chat-title">{t.chat.title}</h2><p>{t.chat.text}</p>
            <CompanionDemo t={t.chat} />
          </section>
          <section className={styles.section} aria-labelledby="progress-title">
            <div className={styles.text}><h2 id="progress-title">{t.progress.title}</h2><p>{t.progress.text}</p></div>
            <div className={styles.week} aria-hidden="true">{t.progress.days.map((day, i) => <div key={day}>
              <span className="lq-tube"><span style={{ blockSize: `${WEEK[i]}%` }} /></span><small>{day}</small>
            </div>)}</div>
            <ul className={styles.badges}>{t.progress.badges.map((name, i) => <li key={name}><LiquidBadge percent={Math.min(100, BADGES[i]!)} size={104} /><span>{name}</span></li>)}</ul>
            <p className={styles.note}>{t.progress.note}</p>
          </section>
          <section id="how-it-works" className={`${styles.section} ${styles.end}`} aria-labelledby="end-title">
            <EndStage className={styles.endStage!} />
            <h2 id="end-title">{t.end[0]}</h2><p>{t.end[1]}</p>
            <Link className="lq-b lq-p" href={main.href}>{main.text}</Link>
          </section>
        </Reveal>
      </main>
      <footer className={styles.footer}>
        <div><span dir="ltr" className={styles.name}>Focusly</span><p>{t.tag}</p></div>
        <LandingLight ar={ar} />
        <nav aria-label={t.more}>
          <a href="#features">{t.features}</a><a href="#how-it-works">{t.how}</a>
          <Link href="/login">{t.login}</Link><Link href="/signup">{t.signup}</Link>
          <Link href="/privacy">{t.privacy}</Link><Link href="/terms">{t.terms}</Link>
        </nav>
      </footer>
    </div>
  );
}
