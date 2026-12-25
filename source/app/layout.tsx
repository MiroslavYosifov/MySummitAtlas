import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SimPlan · Simulation Editor",
  description:
    "Plan the simulation editor, track tasks and milestones, record design decisions and estimate recording storage.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
