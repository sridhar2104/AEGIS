import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "AEGIS · Disruption Recovery Control Tower",
  description: "Multi-agent disruption detection, recovery planning, asset triage and traveller communication",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
