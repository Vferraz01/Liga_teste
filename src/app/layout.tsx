import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Rumo Cotações", template: "%s · Rumo Cotações" },
  description: "Cotação e propostas da Rumo Proteção Veicular",
};

// Tudo depende de login e do banco: nada é pré-renderizado no build.
export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#0f5f5a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
