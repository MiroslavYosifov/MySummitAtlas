import type { Metadata } from "next";
import "@/client/styles/globals.css";

export const metadata: Metadata = {
  title: "MySummitAtlas · Лично работно пространство",
  description: "Проекти, обучение, знания, експерименти и лични планове в MySummitAtlas.",
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" } },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg">
      <body>{children}</body>
    </html>
  );
}
