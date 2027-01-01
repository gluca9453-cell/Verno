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
  const [residenzaOpen, setResidenzaOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
        setPendingImport({ fileName: file.name, items: imported });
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
      { app: "Verno", exportedAt: new Date().toISOString(), memories },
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
            .map((m) => `- ${m.title}:${m.detail}`)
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

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        const reply = cleanOutput(
          data.reply || data.message || data.content || data.text || ""
        );
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m))
        );
        return;
      }

      if (!res.body) throw new Error("Stream non disponibile");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: cleanOutput(accumulated) } : m
          )
        );
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: cleanOutput(accumulated) || "Nessun testo." }
            : m
        )
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  "Non riesco a contattare `/api/chat`. Controlla configurazione e variabili su Vercel.",
              }
            : m
        )
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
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
            width: "100%",
            maxWidth: 960,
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
              <div style={{ fontWeight: 600, fontSize: 16, lineHeight: 1.1 }}>
                Verno
              </div>
              <div style={{ fontSize: 11, color: "#7a7267" }}>
                {MODE_CONFIG[mode].label} · {activeMemories.length} memorie
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {messages.length > 0 && (
              <button
                onClick={startNewChat}
                style={{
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
              onClick={() => setSettingsOpen(true)}
              style={{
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
              Impostazioni
            </button>
            <button
              onClick={() => setResidenzaOpen(true)}
              style={{
                padding: "7px 11px",
                borderRadius: 999,
                border: "1px solid #dfd8ca",
                backgroundColor: "#f3efe6",
