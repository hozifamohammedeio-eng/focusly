import { getSettings } from "@/features/auth/session";
import { cookies } from "next/headers";

import {
  ACCENTS,
  THEMES,
  type Accent,
  type Theme,
} from "@/features/theme/theme-types";

import { LIGHT_SCRIPT } from "@/features/theme/light";
import { LiquidHost } from "@/features/liquid/liquid-host";

import type {
  Metadata,
  Viewport,
} from "next";

import type {
  ReactNode,
} from "react";

import {
  Alexandria,
} from "next/font/google";

import {
  AppProviders,
} from "@/components/providers/app-providers";

import "./globals.css";

/*
 * Typography: Alexandria for everything, Arabic and Latin, as one variable font (the design
 * uses weights 200 to 600). src/styles/tokens.css points every font token to it.
 */
const alexandria =
  Alexandria({
    subsets: [
      "arabic",
      "latin",
    ],

    variable:
      "--font-fx-body",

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
        { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
        { url: "/icon.svg", type: "image/svg+xml" },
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
          "#ecf0ef",
      },

      {
        media:
          "(prefers-color-scheme: dark)",

        color:
          "#060809",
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
        alexandria.variable
      }
      data-motion={
        preferences.get("focusly-motion")?.value === "reduce"
          ? "reduce"
          : "auto"
      }
      data-theme={
        initial.theme
      }
      data-accent={
        initial.accent
      }
      suppressHydrationWarning
    >
      <head>
        {/* Day, dusk or night before the first paint: only the browser knows the visitor's clock. */}
        <script dangerouslySetInnerHTML={{ __html: LIGHT_SCRIPT }} />
      </head>
      <body data-fx-shell>
        <LiquidHost />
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
