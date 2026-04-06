import type { Metadata } from "next";
import { Assistant, Heebo, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const headline = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-headline",
  weight: ["500", "700", "800"],
});

const body = Assistant({
  subsets: ["hebrew", "latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

const hebrew = Assistant({
  subsets: ["hebrew", "latin"],
  variable: "--font-hebrew",
  weight: ["400", "500", "600", "700"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "גינת המרפסת",
  description: "לוח ניטור צמחי מרפסת בעברית וב-RTL",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html dir="rtl" lang="he">
      <body
        className={`${headline.variable} ${body.variable} ${hebrew.variable} ${mono.variable} bg-background font-body text-on-surface antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
