# Focusly

**Plan, Focus, Progress.**

Focusly is a study planner for students, in Arabic and English. You plan your week, study with a focus timer, and see
your progress grow, including a city that you build floor by floor.

- Live app: https://focusly-beige.vercel.app
- Try it without an account: https://focusly-beige.vercel.app/demo (sample data, nothing is saved)

![Home: today's study minutes and the next task](docs/screenshots/home.webp)

## What it does

**Plan**
- Subjects, tasks with priorities and due dates, a weekly planner and a calendar.
- A study schedule for lessons, with browser notifications before they start.
- An optional AI weekly plan: it suggests sessions, and nothing is saved until you accept it.

**Focus**
- A Pomodoro timer and open study, linked to a task. A session continues after a refresh.

**Progress**
- Daily goal, study streak, weekly statistics and time per subject.
- Achievements, and daily and weekly challenges.

**Across the app**
- A study companion that answers questions about your day and helps you add tasks.
- Full right-to-left Arabic and left-to-right English, light and dark themes, and layouts for phones and computers.
- Can be installed as an app from the browser.

| Focus | Planner |
|---|---|
| ![Focus timer](docs/screenshots/focus.webp) | ![Weekly planner](docs/screenshots/planner.webp) |

| Progress | Arabic |
|---|---|
| ![Weekly statistics](docs/screenshots/progress.webp) | ![Home in Arabic](docs/screenshots/home-arabic.webp) |

## The Living City

A completed focus session of 25 minutes or more adds a floor to a building you choose. There are 12 buildings, and the
main tower opens in stages as the others are finished. The city is a 3D scene that follows the time of day, with a 2D
view for devices that cannot show 3D.

![The Living City at sunset](docs/screenshots/living-city.webp)

The screenshots come from the public demo and show sample data.

## Built with

- [Next.js](https://nextjs.org) (App Router), React and TypeScript
- Tailwind CSS and CSS modules
- [Supabase](https://supabase.com): authentication, PostgreSQL with row-level security, and Edge Functions
- [three.js](https://threejs.org) for the 3D city
- Google Gemini for the AI plan and the companion's free-text answers
- Web Push for notifications
- Hosted on Vercel

## Run it locally

Node.js 22 or newer and a Supabase project are needed. `/demo` works without an account.

```bash
npm install
cp .env.example .env.local   # then add your own project URL and publishable key
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:ui` and `npm run build`.

| Folder | Contents |
|---|---|
| `src/app` | routes |
| `src/features` | one folder per product area |
| `supabase` | migrations, Edge Functions and database tests |
| `tests` | automated tests |

## License

Copyright (c) 2026 Hozifa (Focusly). All rights reserved. The code is public to view, but it is not open source. See
[LICENSE](LICENSE). Contact: focusly12@gmail.com

---

<div dir="rtl" lang="ar">

## فوكسلي بالعربية

**خطِّط، ركِّز، تقدَّم.**

فوكسلي تطبيق لتنظيم الدراسة باللغتين العربية والإنجليزية. يساعدك على تخطيط أسبوعك، والدراسة بمؤقّت للتركيز، ومتابعة تقدّمك يومًا بعد يوم.

- **التخطيط:** المواد والمهام، والمخطط الأسبوعي، والتقويم، وجدول الدروس مع إشعارات قبل موعدها.
- **التركيز:** مؤقّت بومودورو أو دراسة مفتوحة، مع ربط الجلسة بمهمة.
- **التقدّم:** الهدف اليومي، وأيام الاستمرار، والإحصاءات، والإنجازات، والتحديات.
- **المدينة الحية:** تضيف كل جلسة تركيز مكتملة مدتها 25 دقيقة أو أكثر طابقًا إلى مبنى تختاره.

الموقع: https://focusly-beige.vercel.app

النسخة التجريبية دون حساب: https://focusly-beige.vercel.app/demo

جميع الحقوق محفوظة. الشيفرة متاحة للاطلاع فقط، وليست مفتوحة المصدر.

</div>
