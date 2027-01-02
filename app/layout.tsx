import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { FocusKeeper } from "../src/shared/ui";
import "./globals.css";

const newsreader = localFont({
  src: "./fonts/newsreader.woff2",
  weight: "300 700",
  display: "swap",
  variable: "--font-newsreader",
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  title: "vend/r",
  description: "a neighbor in need, is a friend indeed",
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <html lang="en" className={newsreader.variable}>
      <body>
        {children}
        <FocusKeeper />
      </body>
    </html>
  );
}
