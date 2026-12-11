import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}

