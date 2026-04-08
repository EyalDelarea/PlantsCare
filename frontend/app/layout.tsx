import type { Metadata, Viewport } from "next";
import { Assistant, Heebo, IBM_Plex_Mono } from "next/font/google";

import { ClientErrorReporter } from "@/components/observability/client-error-reporter";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { AuthProvider } from "@/contexts/auth-context";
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
  applicationName: "גינת המרפסת",
  title: "גינת המרפסת",
  description: "לוח ניטור צמחי מרפסת בעברית וב-RTL",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "גינת המרפסת",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    apple: "/apple-touch-icon.png",
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#c4510e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
        <AuthProvider>
          {children}
          <ClientErrorReporter />
          <InstallPrompt />
        </AuthProvider>
      </body>
    </html>
  );
}
