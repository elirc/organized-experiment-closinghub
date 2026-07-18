import type { Metadata } from "next";

import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClosingHub",
  description: "Real estate transaction and deal management platform"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface font-body text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
