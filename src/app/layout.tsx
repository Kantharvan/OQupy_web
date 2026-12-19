import { AppInstall } from "@/components/ui/app-install";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { FeatureProvider } from "@/context/FeatureContext";
import { AuthProvider } from "@/context/AuthContext";
import { GoogleProvider } from "@/context/GoogleProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffaf6" },
    { media: "(prefers-color-scheme: dark)", color: "#1d1d1e" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.SITE_URL ??
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000"),
  ),
  title: "OpenBee — Be open to your next thing.",
  description:
    "Find creative spaces for dance, music, movement and your next thing.",
  applicationName: "OpenBee",
  appleWebApp: { capable: true, title: "OpenBee" },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-bg-page text-text-primary antialiased">
        <AppInstall>
          <GoogleProvider>
            <AuthProvider>
              <FeatureProvider>{children}</FeatureProvider>
            </AuthProvider>
          </GoogleProvider>
        </AppInstall>
      </body>
    </html>
  );
}
