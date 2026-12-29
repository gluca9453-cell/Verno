import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Verno",
  description: "Assistente AI personale con Memory Vault",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body className="bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
