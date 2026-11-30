import type { Metadata } from "next";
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

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")),
  title: "OpenBee — Be open to your next thing.",
  description: "Find creative spaces for dance, music, movement and your next thing.",
  applicationName: "OpenBee",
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
      <body className="min-h-full flex flex-col bg-bg-page text-white antialiased">
        <GoogleProvider>
          <AuthProvider><FeatureProvider>{children}</FeatureProvider></AuthProvider>
        </GoogleProvider>
      </body>
    </html>
  );
}
