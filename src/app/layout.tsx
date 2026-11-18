import { getSettings } from "@/features/auth/session";
import { cookies } from "next/headers";

import {
  ACCENTS,
  THEMES,
  type Accent,
  type Theme,
} from "@/features/theme/theme-types";

import type {
  Metadata,
  Viewport,
} from "next";

import type {
  ReactNode,
} from "react";

import {
  Marhey,
  Readex_Pro,
} from "next/font/google";

import {
  AppProviders,
} from "@/components/providers/app-providers";

import "./globals.css";

/*
 * Focusly Typography ("Liquid Glass" design system)
 *
 * Display: Marhey. Body: Readex Pro. Both cover Arabic and Latin, so one
 * pair serves both languages. They are variable fonts handled by Next.js
 * font optimization. The legacy --font-focusly-en/-ar names are re-pointed
 * to these in src/styles/tokens.css so existing CSS keeps working.
 */

const readexPro =
  Readex_Pro({
    subsets: [
      "arabic",
      "latin",
    ],

    variable:
      "--font-fx-body",

    display:
      "swap",
  });

const marhey =
  Marhey({
    subsets: [
      "arabic",
      "latin",
    ],

    variable:
      "--font-fx-display",

    display:
      "swap",
  });

export const metadata:
  Metadata = {
    metadataBase: new URL("https://focusly-beige.vercel.app"),
    applicationName: "Focusly",
    title: {
      default:
        "Focusly",

      template:
        "%s · Focusly",
    },

    description:
      "Plan your studies, manage tasks, and stay focused with Focusly.",
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      title: "Focusly",
      statusBarStyle: "default",
    },
  };

export const viewport:
  Viewport = {
    colorScheme:
      "light dark",

    themeColor: [
      {
        media:
          "(prefers-color-scheme: light)",

        color:
          "#ffffff",
      },

      {
        media:
          "(prefers-color-scheme: dark)",

        color:
          "#17191c",
      },
    ],
  };

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const student =
    await getSettings();

  const preferences =
    await cookies();

  const guestTheme =
    preferences
      .get(
        "focusly-theme",
      )
      ?.value as Theme;

  const guestAccent =
    preferences
      .get(
        "focusly-accent",
      )
      ?.value as Accent;

  const initial =
    student.kind ===
    "authenticated"
      ? student.settings
      : {
          theme:
            THEMES.includes(
              guestTheme,
            )
              ? guestTheme
              : (
                  "system" as const
                ),

          accent:
            ACCENTS.includes(
              guestAccent,
            )
              ? guestAccent
              : (
                  "violet" as const
                ),

          locale:
            preferences
              .get(
                "focusly-locale",
              )
              ?.value ===
            "ar"
              ? (
                  "ar" as const
                )
              : (
                  "en" as const
                ),
        };

  return (
    <html
      lang={
        initial.locale
      }
      dir={
        initial.locale ===
        "ar"
          ? "rtl"
          : "ltr"
      }
      className={
        readexPro.variable +
        " " +
        marhey.variable
      }
      data-motion={
        preferences.get("focusly-motion")?.value === "reduce"
          ? "reduce"
          : "auto"
      }
      data-quality={
        preferences.get("focusly-quality")?.value === "light"
          ? "light"
          : "high"
      }
      data-theme={
        initial.theme
      }
      data-accent={
        initial.accent
      }
      suppressHydrationWarning
    >
      <body data-fx-shell>
        <AppProviders
          initial={
            initial
          }
        >
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
