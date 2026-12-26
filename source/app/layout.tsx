import type { Metadata } from "next";
import "@/client/styles/globals.css";

export const metadata: Metadata = {
  title: "Summit · Лично работно пространство",
  description: "Проекти, обучение, знания, експерименти и лични планове в Summit.",
  icons: { icon: "/hub/peak.svg", shortcut: "/hub/peak.svg" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg">
      <body>{children}</body>
    </html>
  );
}
