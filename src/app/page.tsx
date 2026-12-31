"use client";

import React from "react";

function VernoMark({ size = 36 }: { size?: number }) {
  const iconSize = Math.round(size * 0.56);
  return (
    <span
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        backgroundColor: "#faf9f6",
        border: "1px solid #e7e3d8",
        flexShrink: 0,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={iconSize}
        height={iconSize}
        style={{
          width: iconSize,
          height: iconSize,
          display: "block",
          flexShrink: 0,
        }}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path
          d="M5.2 9.2C7.1 14.8 9.6 18.2 12 18.2s4.9-3.4 6.8-9"
          stroke="#b0893e"
          strokeWidth="2.2"
        />
        <circle cx="12" cy="7.6" r="1.65" fill="#18181b" />
      </svg>
    </span>
  );
}

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        backgroundColor: "#faf9f6",
        color: "#18181b",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <VernoMark size={40} />
        <span style={{ fontSize: 22, letterSpacing: "0.02em" }}>Verno</span>
      </div>
    </main>
  );
}
