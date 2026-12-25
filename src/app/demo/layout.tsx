import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoShell } from "@/features/demo/provider";

/** The public trial: no account and no server data. See src/features/demo. */
export const metadata: Metadata = {
  title: { default: "النسخة التجريبية", template: "%s · Focusly" },
  description: "جرّب Focusly ببيانات توضيحية، دون حساب.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
