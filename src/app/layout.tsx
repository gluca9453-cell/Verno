import type { Metadata } from "next";
import React from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Verno",
  description: "Spazio di conversazione Verno",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body className="bg-[#faf9f6] text-[#18181b] antialiased">
        {children}
      </body>
    </html>
  );
}
