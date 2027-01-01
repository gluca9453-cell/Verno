"use client";

import React, { useState, useRef, useEffect } from "react";

type Mode = "chiaro" | "strategico" | "creativo";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: Mode;
  timestamp: string;
};

type MemoryItem = {
  id: string;
  title: string;
  detail: string;
  active: boolean;
};

const MODE_CONFIG: Record<
  Mode,
  { label: string; hint: string; prompt: string }
> = {
  chiaro: {
    label: "Chiaro",
    hint: "Diretto, concreto, zero giri di parole",
    prompt: "Rispondi in modo chiaro, diretto, concreto e ben organizzato.",
  },
  strategico: {
    label: "Strategico",
    hint: "Struttura, opzioni e prossimo passo",
    prompt:
      "Ragiona da stratega: analizza contesto, pro/contro e chiudi con un piano d'azione concreto.",
  },
  creativo: {
    label: "Creativo",
    hint: "Angoli originali, idee fuori dagli schemi",
    prompt:
      "Proponi prospettive originali, metafore eleganti e soluzioni fuori dal comune.",
  },
};

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: "m1",
    title: "Identità Verno",
    detail: "Tono elegante, essenziale, orientato alla qualità e alla chiarezza.",
    active: true,
  },
  {
    id: "m2",
    title: "Obiettivo attuale",
    detail: "Costruire un'esperienza AI unica, diversa dalle solite chat standard.",
    active: true,
  },
];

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

function nowTime() {
  return new Date().toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function VernoPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("chiaro");
  const [loading, setLoading] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemDetail, setNewMemDetail] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("verno_memories_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setMemories(parsed);
      }
    } catch {
      // ignora errori storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("verno_memories_v1", JSON.stringify(memories));
    } catch {
      // ignora errori storage
    }
  }, [memories]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const activeMemories = memories.filter((m) => m.active);

  function showNotice(text: string) {
    setSavedNotice(text);
    setTimeout(() => setSavedNotice(null), 2200);
  }

  function addMemory(title: string, detail: string) {
    const t = title.trim();
    const d = detail.trim();
    if (!t || !d) return;
    setMemories((prev) => [
      { id: crypto.randomUUID(), title: t, detail: d, active: true },
      ...prev,
    ]);
    showNotice("Salvato nel Memory Vault");
  }

  function toggleMemory(id: string) {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, active: !m.active } : m))
    );
  }

  function removeMemory(id: string) {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }

  function startNewAtelier() {
    if (loading) return;
    setMessages([]);
    setInput("");
    showNotice("Nuovo Atelier avviato");
  }

  async function copyMessage(id: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      showNotice("Risposta copiata");
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      showNotice("Impossibile copiare in questo browser");
    }
  }

  async function handleSend(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      mode,
      timestamp: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    const memoryContext =
      activeMemories.length > 0
        ? `\n\nContesto attivo dal Memory Vault dell'utente:\n${activeMemories
            .map((m) => `- ${m.title}:${m.detail}`)
            .join("\n")}`
        : "";

    const systemPrompt = `${MODE_CONFIG[mode].prompt}${memoryContext}`;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          system: systemPrompt,
          systemPrompt,
          messages: [...messages, userMsg].map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const reply =
        data.reply ||
        data.message ||
        data.content ||
        data.text ||
        "Risposta ricevuta, ma il formato del server non contiene testo.";

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: reply,
          mode,
          timestamp: nowTime(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            "Non riesco ancora a contattare `/api/chat`. Controlla che la route API e la variabile di ambiente siano configurate su Vercel — nel frattempo tutta la nuova interfaccia di Verno e il Memory Vault sono già operativi.",
          mode,
          timestamp: nowTime(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        backgroundColor: "#faf9f6",
        color: "#18181b",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        display: "flex",
        flexDirection: "column",
      }}
    >
      <style>{`
        .verno-bubble-assistant {
          max-width: 82%;
        }
        .verno-bubble-user {
          max-width: 82%;
        }
        @media (max-width: 640px) {
          .verno-bubble-assistant {
            max-width: 100%;
            width: 100%;
          }
          .verno-bubble-user {
            max-width: 90%;
          }
        }
      `}</style>

      {/* Header minimale */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          backgroundColor: "rgba(250, 249, 246, 0.92)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid #e7e3d8",
          padding: "12px 16px",
        }}
      >
        <div
          style={{
            maxWidth: 880,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <VernoMark size={34} />
            <div>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 16,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.1,
                }}
              >
                Verno
              </div>
              <div style={{ fontSize: 11, color: "#71717a" }}>
                {MODE_CONFIG[mode].label} · {activeMemories.length} memorie attive
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {messages.length > 0 && (
              <button
                onClick={startNewAtelier}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "7px 11px",
                  borderRadius: 999,
                  border: "1px solid #e7e3d8",
                  backgroundColor: "transparent",
                  color: "#52525b",
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Nuovo Atelier
              </button>
            )}

            <button
              onClick={() => setVaultOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 13px",
                borderRadius: 999,
                border: "1px solid #e7e3d8",
                backgroundColor: "#ffffff",
                color: "#18181b",
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: "#b0893e",
                  display: "inline-block",
                }}
              />
              Vault ({activeMemories.length})
            </button>
          </div>
        </div>
      </header>

      {/* Corpo centrale */}
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 880,
          margin: "0 auto",
          padding: "20px 16px 160px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Bussola di pensiero */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 6,
            marginBottom: 24,
            flexWrap: "wrap",
          }}
        >
          {(Object.keys(MODE_CONFIG) as Mode[]).map((k) => {
            const active = mode === k;
            return (
              <button
                key={k}
                onClick={() => setMode(k)}
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: "pointer",
                  border: active
                    ? "1px solid #18181b"
                    : "1px solid #e7e3d8",
                  backgroundColor: active ? "#18181b" : "transparent",
                  color: active ? "#faf9f6" : "#52525b",
                  transition: "all 0.15s ease",
                }}
              >
                {MODE_CONFIG[k].label}
              </button>
            );
          })}
        </div>

        {/* Stato iniziale editoriale */}
        {messages.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "32px 0",
            }}
          >
            <VernoMark size={56} />
            <h1
              style={{
                marginTop: 18,
                fontSize: 28,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                color: "#18181b",
              }}
            >
              Pensa con calma. Costruisci meglio.
            </h1>
            <p
              style={{
                marginTop: 8,
                fontSize: 15,
                color: "#71717a",
                maxWidth: 440,
                lineHeight: 1.5,
              }}
            >
              {MODE_CONFIG[mode].hint}. Ogni risposta usa il contesto che tieni
              acceso nel tuo Memory Vault.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 10,
                width: "100%",
                maxWidth: 680,
                marginTop: 28,
              }}
            >
              {[
                {
                  title: "Rendi unico un progetto",
                  prompt:
                    "Aiutami a trovare 3 idee originali che differenzino davvero il mio progetto dalla concorrenza.",
                },
                {
                  title: "Trasforma caos in piano",
                  prompt:
                    "Ho troppe idee aperte: aiutami a scegliere le 2 priorità più importanti e a creare un piano per questa settimana.",
                },
                {
                  title: "Scrivi con stile",
                  prompt:
                    "Scrivi una presentazione breve, elegante e memorabile di ciò che faccio, senza frasi fatte.",
                },
              ].map((card) => (
                <button
                  key={card.title}
                  onClick={() => handleSend(card.prompt)}
                  style={{
                    textAlign: "left",
                    padding: "14px 16px",
                    borderRadius: 14,
                    border: "1px solid #e7e3d8",
                    backgroundColor: "#ffffff",
                    color: "#18181b",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 4,
                      color: "#18181b",
                    }}
                  >
                    {card.title}
                  </div>
                  <div style={{ fontSize: 12, color: "#71717a", lineHeight: 1.4 }}>
                    {card.prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  display: "flex",
                  justifyContent:
                    m.role === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  className={
