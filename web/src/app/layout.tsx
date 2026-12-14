import type { Metadata } from "next";
import "./globals.css";
import AuthHistoryGuard from "@/components/auth-history-guard";

export const metadata: Metadata = {
  title: "iLearn | Learn with confidence",
  description: "Your courses, live sessions, and learning progress in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body><AuthHistoryGuard />{children}</body>
    </html>
  );
}

