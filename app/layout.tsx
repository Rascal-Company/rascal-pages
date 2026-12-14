import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "./components/providers/ToastProvider";
import { RascalLinkRoot } from "./components/providers/RascalLinkRoot";
import { QueryProvider } from "./components/providers/QueryProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rascal Pages",
  description: "Sivustorakentaja",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <QueryProvider>
          <RascalLinkRoot>
            <ToastProvider>{children}</ToastProvider>
          </RascalLinkRoot>
        </QueryProvider>
      </body>
    </html>
  );
}
