import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: "AI Receptionist",
};

export default function WidgetLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-transparent antialiased">{children}</body>
    </html>
  );
}
