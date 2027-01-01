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

type PendingImport = {
  fileName: string;
  items: MemoryItem[];
};

const MODE_CONFIG: Record<
  Mode,
  { label: string; hint: string; policy: string; prompt: string }
> = {
  chiaro: {
    label: "Chiaro",
    hint: "Diretto, concreto, zero giri di parole",
    policy: "Vault: solo attive · Rigore alto",
    prompt:
      "Rispondi in modo chiaro, diretto, concreto e ben organizzato. Non inventare dettagli assenti dal contesto.",
  },
  strategico: {
    label: "Strategico",
    hint: "Struttura, opzioni e prossimo passo",
    policy: "Vault: contesto progetto · Trade-off",
    prompt:
      "Ragiona da stratega: analizza contesto, pro/contro, esplicita le ipotesi e chiudi con un piano d'azione concreto.",
  },
  creativo: {
    label: "Creativo",
    hint: "Angoli originali, idee fuori dagli schemi",
    policy: "Vault: esplorazione · Metafore",
    prompt:
      "Proponi prospettive originali, metafore eleganti e soluzioni fuori dal comune, senza spacciare idee per fatti certi.",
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

function cleanOutput(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(
      /^(Capisco|Certo|Certamente|Va bene|È normale sentirsi [^.!?\n]+|È un passo importante)[.!,]?\s*/i,
      ""
    )
    .replace(
      /\s*(Se hai (domande|bisogno|curiosità)[^.?!]*[.?!]|Chiedi pure[^.?!]*[.?!]|Vuoi sapere[^.?!]*[.?!]|Ti interessa[^.?!]*[.?!]|Di cosa ti piacerebbe parlare\??|È meglio chiedere direttamente[^.?!]*[.?!])\s*$/gi,
      ""
    )
    .trim();
}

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
        border: "1px solid #e5dfd2",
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
        <circle cx="12" cy="7.6" r="1.65" fill="#464039" />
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

function buildVaultMarkdown(items: MemoryItem[]): string {
  const dateLabel = new Date().toISOString().slice(0, 10);
  const activeCount = items.filter((m) => m.active).length;

  const lines = [
    "# Verno — Memory Vault",
    "",
    `- Esportato il: ${dateLabel}`,
    `- Memorie totali: ${items.length}`,
    `- Memorie attive: ${activeCount}`,
    "",
  ];

  items.forEach((item, index) => {
    lines.push(`## ${index + 1}. ${item.title}`);
    lines.push(`Stato: ${item.active ? "Attiva" : "Spenta"}`);
    lines.push("");
    lines.push(item.detail);
    lines.push("");
  });

  return lines.join("\n").trim();
}

function parseImportedMemories(rawText: string): MemoryItem[] | null {
  const parsed = JSON.parse(rawText);
  const candidates = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.memories)
    ? parsed.memories
    : null;

  if (!candidates) return null;

  const cleaned: MemoryItem[] = [];
  for (const item of candidates) {
    if (!item || typeof item !== "object") continue;
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const detail = typeof item.detail === "string" ? item.detail.trim() : "";
    if (!title || !detail) continue;
    cleaned.push({
      id:
        typeof item.id === "string" && item.id.trim()
          ? item.id.trim()
          : crypto.randomUUID(),
      title,
      detail,
      active: typeof item.active === "boolean" ? item.active : true,
    });
  }

  return cleaned.length > 0 ? cleaned : null;
}

function countNewMemories(current: MemoryItem[], imported: MemoryItem[]): number {
  const existingIds = new Set(current.map((m) => m.id));
  const existingKeys = new Set(
    current.map((m) => `${m.title.toLowerCase()}::${m.detail.toLowerCase()}`)
  );

  let added = 0;
  for (const item of imported) {
    const key = `${item.title.toLowerCase()}::${item.detail.toLowerCase()}`;
    if (existingIds.has(item.id) || existingKeys.has(key)) continue;
    existingIds.add(item.id);
    existingKeys.add(key);
    added += 1;
  }
  return added;
}

export default function VernoPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("chiaro");
  const [loading, setLoading] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemDetail, setNewMemDetail] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  const hasInput = Boolean(input.trim());
  const pendingNewCount = pendingImport
    ? countNewMemories(memories, pendingImport.items)
    : 0;

  function showNotice(text: string) {
    setSavedNotice(text);
    setTimeout(() => setSavedNotice(null), 2400);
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

  function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const imported = parseImportedMemories(text);
        if (!imported) {
          setPendingImport(null);
          showNotice("JSON non valido o senza memorie");
          return;
        }

        setPendingImport({
          fileName: file.name,
          items: imported,
        });
      } catch {
        setPendingImport(null);
        showNotice("Impossibile leggere il file .json");
      }
    };
    reader.onerror = () => {
      setPendingImport(null);
      showNotice("Errore durante la lettura del file");
    };
    reader.readAsText(file, "utf-8");
  }

  function applyPendingImport(modeOverride?: "merge" | "replace") {
    if (!pendingImport) return;
    const effectiveMode = modeOverride ?? importMode;
    const imported = pendingImport.items;

    if (effectiveMode === "replace") {
      setMemories(imported);
      setPendingImport(null);
      showNotice(`Caveau sostituito (${imported.length} voci)`);
      return;
    }

    let addedCount = 0;
    setMemories((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const existingKeys = new Set(
        prev.map((m) => `${m.title.toLowerCase()}::${m.detail.toLowerCase()}`)
      );
      const merged = [...prev];

      for (const item of imported) {
        const key = `${item.title.toLowerCase()}::${item.detail.toLowerCase()}`;
        if (existingIds.has(item.id) || existingKeys.has(key)) continue;
        merged.push(item);
        existingIds.add(item.id);
        existingKeys.add(key);
        addedCount += 1;
      }
      return merged;
    });

    setPendingImport(null);
    showNotice(
      addedCount > 0
        ? `Importate ${addedCount} nuove voci`
        : "Nessuna voce nuova da aggiungere"
    );
  }

  function downloadFile(filename: string, content: string, mimeType: string) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotice(`Scaricato ${filename}`);
    } catch {
      showNotice("Impossibile avviare il download");
    }
  }

  function exportVaultMarkdown() {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `verno-vault-${dateStamp}.md`,
      buildVaultMarkdown(memories),
      "text/markdown;charset=utf-8"
    );
  }

  function exportVaultJson() {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const payload = JSON.stringify(
      {
        app: "Verno",
        exportedAt: new Date().toISOString(),
        memories,
      },
      null,
      2
    );
    downloadFile(
      `verno-vault-${dateStamp}.json`,
      payload,
      "application/json;charset=utf-8"
    );
  }

  async function copyVaultMarkdown() {
    try {
      await navigator.clipboard.writeText(buildVaultMarkdown(memories));
      showNotice("Vault copiato in Markdown");
    } catch {
      showNotice("Impossibile copiare in questo browser");
    }
  }

  function startNewChat() {
    if (loading) return;
    setMessages([]);
    setInput("");
    showNotice("Nuova chat avviata");
  }

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    showNotice("Generazione interrotta");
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

    const assistantId = crypto.randomUUID();
    const assistantMsg: Message = {
      id: assistantId,
      role: "assistant",
      content: "",
      mode,
      timestamp: nowTime(),
    };

    const historyForApi = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    const memoryContext =
      activeMemories.length > 0
        ? `\n\nContesto attivo dal Memory Vault dell'utente:\n${activeMemories
            .map((m) => `- ${m.title}: ${m.detail}`)
            .join("\n")}`
        : "";

    const systemPrompt = `${MODE_CONFIG[mode].prompt}${memoryContext}`;

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          mode,
          system: systemPrompt,
          systemPrompt,
          messages: historyForApi,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        const reply = cleanOutput(
          data.reply ||
            data.message ||
            data.content ||
            data.text ||
            "Risposta ricevuta, ma il formato del server non contiene testo."
        );

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m))
        );
        return;
      }

      if (!res.body) {
        throw new Error("Stream non disponibile");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        const liveText = cleanOutput(accumulated);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: liveText } : m
          )
        );
      }

      const finalText = cleanOutput(accumulated);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: finalText || "Nessun testo ricevuto dallo stream.",
              }
            : m
        )
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  "Non riesco ancora a contattare `/api/chat`. Controlla che la route API e le variabili di ambiente siano configurate su Vercel.",
              }
            : m
        )
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        backgroundColor: "#faf8f4",
        color: "#2c2823",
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
        .verno-starter-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 10px;
          width: 100%;
          max-width: 680px;
          margin-top: 20px;
        }
        .verno-card-desc {
          font-size: 12px;
          color: #7a7267;
          line-height: 1.38;
        }
        @media (max-width: 640px) {
          .verno-bubble-assistant {
            max-width: 100%;
            width: 100%;
          }
          .verno-bubble-user {
            max-width: 90%;
          }
          .verno-starter-grid {
            grid-template-columns: 1fr;
            gap: 8px;
            margin-top: 16px;
          }
          .verno-card-desc {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
        }
      `}</style>

      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          backgroundColor: "rgba(250, 248, 244, 0.94)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid #e6e0d4",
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
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <VernoMark size={34} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 16,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.1,
                  color: "#2c2823",
                }}
              >
                Verno
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#7a7267",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {MODE_CONFIG[mode].label} · {activeMemories.length} memorie
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {messages.length > 0 && (
              <button
                onClick={startNewChat}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  whiteSpace: "nowrap",
                  padding: "7px 11px",
                  borderRadius: 999,
                  border: "1px solid #dfd8ca",
                  backgroundColor: "#f3efe6",
                  color: "#4a443d",
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Nuova chat
              </button>
            )}

            <button
              onClick={() => setVaultOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                whiteSpace: "nowrap",
                gap: 6,
                padding: "7px 12px",
                borderRadius: 999,
                border: "1px solid #dfd8ca",
                backgroundColor: "#fffdf9",
                color: "#2c2823",
                fontSize: 12,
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
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            marginBottom: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 6,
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
                    border: active ? "1px solid #7f5f24" : "1px solid #e2dbd0",
                    backgroundColor: active ? "#7f5f24" : "#fffdf9",
                    color: active ? "#fffdf9" : "#665f56",
                    transition: "all 0.15s ease",
                  }}
                >
                  {MODE_CONFIG[k].label}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11, color: "#877f73" }}>
            {MODE_CONFIG[mode].policy}
          </div>
        </div>

        {messages.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "16px 0",
            }}
          >
            <VernoMark size={52} />
            <h1
              style={{
                marginTop: 14,
                fontSize: 26,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                color: "#2c2823",
              }}
            >
              Pensa con calma. Costruisci meglio.
            </h1>
            <p
              style={{
                marginTop: 6,
                fontSize: 14,
                color: "#7a7267",
                maxWidth: 440,
                lineHeight: 1.48,
              }}
            >
              {MODE_CONFIG[mode].hint}. Ogni risposta usa il contesto che tieni
              acceso nel tuo Memory Vault.
            </p>

            <div className="verno-starter-grid">
              {[
                {
                  title: "Rendi unico un progetto",
                  prompt:
                    "3 idee originali per differenziare Verno dalle chat standard.",
                },
                {
                  title: "Trasforma caos in piano",
                  prompt:
                    "Aiutami a scegliere 2 priorità per questa settimana e un piano.",
                },
                {
                  title: "Scrivi con stile",
                  prompt:
                    "Presentazione breve ed elegante di Verno, senza frasi fatte.",
                },
              ].map((card) => (
                <button
                  key={card.title}
                  onClick={() => handleSend(card.prompt)}
                  style={{
                    textAlign: "left",
                    padding: "11px 14px",
                    borderRadius: 13,
                    border: "1px solid #e6e0d4",
                    backgroundColor: "#fffdf9",
                    color: "#2c2823",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 3,
                      color: "#2c2823",
                    }}
                  >
                    {card.title}
                  </div>
                  <div className="verno-card-desc">{card.prompt}</div>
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
                    m.role === "user"
                      ? "verno-bubble-user"
                      : "verno-bubble-assistant"
                  }
                  style={{
                    padding: m.role === "user" ? "12px 16px" : "16px 19px",
                    borderRadius: 16,
                    backgroundColor: m.role === "user" ? "#efe6d5" : "#fffdf9",
                    color: m.role === "user" ? "#3c352d" : "#2c2823",
                    border:
                      m.role === "user"
                        ? "1px solid #dfd3bc"
                        : "1px solid #e6e0d4",
                    fontSize: 15,
                    lineHeight: 1.62,
                    whiteSpace: "pre-wrap",
                    boxShadow:
                      m.role === "assistant"
                        ? "0 2px 10px rgba(75, 69, 62, 0.04)"
                        : "none",
                  }}
                >
                  {m.content || (loading && m.role === "assistant" ? "..." : "")}

                  <div
                    style={{
                      marginTop: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      flexWrap: "wrap",
                      fontSize: 11,
                      color: m.role === "user" ? "#7a7064" : "#877f73",
                    }}
                  >
                    <span>
                      {m.mode ? `${MODE_CONFIG[m.mode].label} · ` : ""}
                      {m.timestamp}
                    </span>

                    {m.role === "assistant" && m.content && (
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <button
                          onClick={() => copyMessage(m.id, m.content)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "#665f56",
                            fontSize: 11,
                            fontWeight: 500,
                            cursor: "pointer",
                          }}
                        >
                          {copiedId === m.id ? "Copiato" : "Copia"}
                        </button>

                        <button
                          onClick={() =>
                            addMemory(
                              `Nota ${m.timestamp}`,
                              m.content.slice(0, 180)
                            )
                          }
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "#7f5f24",
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          + Salva nel Vault
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 14px",
                  borderRadius: 14,
                  border: "1px solid #e6e0d4",
                  backgroundColor: "#fffdf9",
                  fontSize: 13,
                  color: "#7a7267",
                  width: "fit-content",
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: "#b0893e",
                  }}
                />
                Verno sta elaborando in modalità {MODE_CONFIG[mode].label}...
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          padding: "12px 16px 20px",
          background:
            "linear-gradient(to top, #faf8f4 72%, rgba(250,248,244,0))",
        }}
      >
        <div
          style={{
            maxWidth: 880,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#fffdf9",
            border: "1px solid #dfd8ca",
            borderRadius: 999,
            padding: "6px 6px 6px 16px",
            boxShadow: "0 4px 20px rgba(75,69,62,0.06)",
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={`Chiedi a Verno (${MODE_CONFIG[mode].label})...`}
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              background: "transparent",
              fontSize: 15,
              color: "#2c2823",
            }}
          />
          {loading ? (
            <button
              onClick={stopStreaming}
              style={{
                padding: "9px 16px",
                borderRadius: 999,
                border: "1px solid #dfd8ca",
                backgroundColor: "#f3efe6",
                color: "#4a443d",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Stop
            </button>
          ) : (
            <button
              onClick={() => handleSend()}
              disabled={!hasInput}
              style={{
                padding: "9px 18px",
                borderRadius: 999,
                border: hasInput ? "1px solid #6b4f1d" : "none",
                backgroundColor: hasInput ? "#7f5f24" : "#e7e1d5",
                color: hasInput ? "#fffdf9" : "#8c8478",
                fontSize: 13,
                fontWeight: 600,
                cursor: hasInput ? "pointer" : "not-allowed",
                transition: "background-color 0.15s ease",
              }}
            >
              Invia
            </button>
          )}
        </div>
      </div>

      {savedNotice && (
        <div
          style={{
            position: "fixed",
            top: 72,
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#4b453e",
            color: "#faf8f4",
            padding: "7px 14px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            zIndex: 50,
          }}
        >
          {savedNotice}
        </div>
      )}

      {vaultOpen && (
        <div
          onClick={() => setVaultOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(44,40,35,0.28)",
            zIndex: 40,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 380,
              height: "100%",
              backgroundColor: "#faf8f4",
              borderLeft: "1px solid #e6e0d4",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 16,
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0, color: "#2c2823" }}>
                  Memory Vault
                </h2>
                <p style={{ fontSize: 12, color: "#7a7267", margin: "2px 0 0" }}>
                  Scegli cosa Verno deve ricordare ora
                </p>
              </div>
              <button
                onClick={() => setVaultOpen(false)}
                style={{
                  border: "1px solid #dfd8ca",
                  background: "#fffdf9",
                  color: "#2c2823",
                  borderRadius: 999,
                  padding: "6px 12px",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Chiudi
              </button>
            </div>

            <div
              style={{
                backgroundColor: "#f3efe6",
                border: "1px solid #e2dbd0",
                borderRadius: 14,
                padding: 12,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: "#2c2823" }}>
                  Porta via il Caveau
                </span>
                <span style={{ fontSize: 11, color: "#7a7267" }}>
                  {memories.length} {memories.length === 1 ? "voce" : "voci"}
                </span>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  onClick={exportVaultMarkdown}
                  disabled={memories.length === 0}
                  style={{
                    flex: 1,
                    minWidth: 110,
                    border: "1px solid #dfd8ca",
                    backgroundColor: "#fffdf9",
                    color: "#2c2823",
                    borderRadius: 10,
                    padding: "7px 10px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: memories.length === 0 ? "not-allowed" : "pointer",
                  }}
                >
                  Scarica .md
                </button>
                <button
                  onClick={exportVaultJson}
                  disabled={memories.length === 0}
                  style={{
                    flex: 1,
                    minWidth: 110,
                    border: "1px solid #dfd8ca",
                    backgroundColor: "#fffdf9",
                    color: "#2c2823",
                    borderRadius: 10,
                    padding: "7px 10px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: memories.length === 0 ? "not-allowed" : "pointer",
                  }}
                >
                  Scarica .json
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 6,
                  paddingTop: 2,
                  flexWrap: "wrap",
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  style={{ display: "none" }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: "1px solid #dfd8ca",
                    backgroundColor: "#fffdf9",
                    color: "#2c2823",
                    borderRadius: 10,
                    padding: "6px 10px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Importa .json
                </button>

                <div style={{ display: "flex", gap: 4 }}>
                  {(["merge", "replace"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setImportMode(m)}
                      style={{
                        border:
                          importMode === m
                            ? "1px solid #7f5f24"
                            : "1px solid #dfd8ca",
                        backgroundColor: importMode === m ? "#7f5f24" : "#fffdf9",
                        color: importMode === m ? "#fffdf9" : "#665f56",
                        borderRadius: 999,
                        padding: "4px 9px",
                        fontSize: 11,
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      {m === "merge" ? "Unisci" : "Sostituisci"}
                    </button>
                  ))}
                </div>
              </div>

              {pendingImport && (
                <div
                  style={{
                    backgroundColor: "#fffdf9",
                    border: "1px solid #b0893e",
                    borderRadius: 12,
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: 12,
                        color: "#2c2823",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {pendingImport.fileName}
                    </strong>
                    <span style={{ fontSize: 11, color: "#7f5f24", fontWeight: 600 }}>
                      {pendingImport.items.length} voci
                    </span>
                  </div>

                  <div style={{ fontSize: 11, color: "#665f56" }}>
                    In Unisci: {pendingNewCount}{" "}
                    {pendingNewCount === 1 ? "nuova voce" : "nuove voci"} · In
                    Sostituisci: {pendingImport.items.length} totali
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {pendingImport.items.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        style={{
                          fontSize: 11,
                          color: "#2c2823",
                          backgroundColor: "#faf8f4",
                          borderRadius: 8,
                          padding: "5px 8px",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.title}
                      </div>
                    ))}
                    {pendingImport.items.length > 3 && (
                      <div style={{ fontSize: 10, color: "#7a7267" }}>
                        +{pendingImport.items.length - 3} altre voci
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      onClick={() => applyPendingImport("merge")}
                      style={{
                        flex: 1,
                        border: "1px solid #7f5f24",
                        backgroundColor: importMode === "merge" ? "#7f5f24" : "#fffdf9",
                        color: importMode === "merge" ? "#fffdf9" : "#7f5f24",
                        borderRadius: 9,
                        padding: "6px 8px",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Conferma Unisci
                    </button>
                    <button
                      onClick={() => applyPendingImport("replace")}
                      style={{
                        flex: 1,
                        border: "1px solid #7f5f24",
                        backgroundColor:
                          importMode === "replace" ? "#7f5f24" : "#fffdf9",
                        color: importMode === "replace" ? "#fffdf9" : "#7f5f24",
                        borderRadius: 9,
                        padding: "6px 8px",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Conferma Sostituisci
                    </button>
                    <button
                      onClick={() => setPendingImport(null)}
                      style={{
                        border: "1px solid #dfd8ca",
                        backgroundColor: "#f3efe6",
                        color: "#4a443d",
                        borderRadius: 9,
                        padding: "6px 8px",
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      Annulla
