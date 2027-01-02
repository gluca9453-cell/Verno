"use client";

import { useEffect, useRef, useState } from "react";

type Mode = "Chiaro" | "Strategico" | "Creativo";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  time: string;
}

interface MemoryItem {
  id: string;
  text: string;
  createdAt: string;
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

function formatTime() {
  return new Date().toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDisplayText(text: string) {
  return text
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .trim();
}

function compressImage(file: File, maxSize = 1024, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Immagine non valida"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Errore lettura immagine"));
    reader.readAsDataURL(file);
  });
}

const STORAGE_MEMORIES_KEY = "verno_vault_memories_v1";

export default function Home() {
  const [mode, setMode] = useState<Mode>("Strategico");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [residenzaOpen, setResidenzaOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceAuto, setVoiceAuto] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MEMORIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemoryItem[];
        if (Array.isArray(parsed)) setMemories(parsed);
      }
    } catch {
      // ignora errori di storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORIES_KEY, JSON.stringify(memories));
    } catch {
      // ignora errori di storage
    }
  }, [memories]);

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }

  function speakText(id: string, rawText: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const text = formatDisplayText(rawText);
    if (!text) return;

    if (speakingId === id) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId((curr) => (curr === id ? null : curr));
    utterance.onerror = () => setSpeakingId((curr) => (curr === id ? null : curr));
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  }

  function toggleVoiceInput() {
    if (typeof window === "undefined") return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Il riconoscimento vocale non è supportato da questo browser.");
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = "it-IT";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setPendingImage(dataUrl);
    } catch {
      alert("Impossibile leggere questa immagine.");
    }
  }

  function handleNewChat() {
    stopSpeaking();
    setMessages([]);
    setInput("");
    setPendingImage(null);
  }

  function handleSaveMemory(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setMemories((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: clean,
        createdAt: formatTime(),
      },
      ...prev,
    ]);
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } catch {
      // ignora se clipboard non disponibile
    }
  }

  async function handleSend() {
    const text = input.trim();
    const imageToSend = pendingImage;
    if ((!text && !imageToSend) || sending) return;

    stopSpeaking();

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text || (imageToSend ? "Analizza questa immagine." : ""),
      image: imageToSend || undefined,
      time: formatTime(),
    };

    const assistantId = `a-${Date.now()}`;
    const nextMessages = [...messages, userMsg];
    setMessages([
      ...nextMessages,
      { id: assistantId, role: "assistant", content: "", time: formatTime() },
    ]);
    setInput("");
    setPendingImage(null);
    setSending(true);

    const modeHint =
      mode === "Chiaro"
        ? "Rispondi in modo chiaro, diretto ed essenziale."
        : mode === "Creativo"
        ? "Rispondi con idee originali, concrete e fuori dagli schemi."
        : "Rispondi in modo strategico, evidenziando priorità e passi pratici solo quando utile.";

    const relevantMemories = memories.slice(0, 6).map((m) => m.text.slice(0, 220));
    const memoryBlock =
      relevantMemories.length > 0
        ? `\nContesto opzionale dal Vault (usalo solo se direttamente pertinente alla domanda):\n${relevantMemories
            .map((t) => `- ${t}`)
            .join("\n")}`
        : "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemPrompt: `Sei Verno. ${modeHint}${memoryBlock}`,
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
            image: m.image,
          })),
        }),
      });

      if (!res.ok) {
        const rawText = await res.text().catch(() => "");
        let detail = rawText;
        try {
          const parsed = JSON.parse(rawText) as { error?: string };
          if (parsed?.error) detail = parsed.error;
        } catch {
          // non era JSON
        }
        throw new Error(`HTTP ${res.status}: ${detail || "Errore dal server"}`);
      }

      if (!res.body) {
        const plain = await res.text();
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: plain } : m))
        );
        if (voiceAuto) speakText(assistantId, plain);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fullText += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: fullText } : m))
        );
      }

      if (!fullText.trim()) {
        throw new Error("Risposta vuota ricevuta da /api/chat.");
      }

      if (voiceAuto) {
        speakText(assistantId, fullText);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Errore: ${err.message}`
          : "Errore di connessione durante l'invio del messaggio.";
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: msg } : m))
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#f7f4ed",
        color: "#2c2823",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          padding: "12px 16px",
          borderBottom: "1px solid #ece6da",
          backgroundColor: "#faf8f4",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <VernoMark size={36} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#18181b", lineHeight: 1.2 }}>
              Verno
            </div>
            <div
              style={{
                fontSize: 12,
                color: "#665f56",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {mode} · {memories.length} memorie
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleNewChat}
            style={{
              border: "1px solid #dfd8ca",
              backgroundColor: "#fffdf9",
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
          >
            Nuova chat
          </button>
          <button
            type="button"
            onClick={() => {
              if (voiceAuto) stopSpeaking();
              setVoiceAuto((v) => !v);
            }}
            style={{
              border: voiceAuto ? "1px solid #6b5326" : "1px solid #dfd8ca",
              backgroundColor: voiceAuto ? "#6b5326" : "#fffdf9",
              color: voiceAuto ? "#fffdf9" : "#2c2823",
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
          >
            {voiceAuto ? "🔊 Voce auto ON" : "🔇 Voce auto"}
          </button>
          <button
            type="button"
            onClick={() => setResidenzaOpen(true)}
            style={{
              border: "1px solid #dfd8ca",
              backgroundColor: "#fffdf9",
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
          >
            Residenza
          </button>
          <button
            type="button"
            onClick={() => setVaultOpen(true)}
            style={{
              border: "1px solid #dfd8ca",
              backgroundColor: "#fffdf9",
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
          >
            ● Vault ({memories.length})
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 760,
          margin: "0 auto",
          padding: "16px 16px 140px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          {(["Chiaro", "Strategico", "Creativo"] as Mode[]).map((item) => {
            const active = mode === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setMode(item)}
                style={{
                  border: active ? "1px solid #6b5326" : "1px solid #dfd8ca",
                  backgroundColor: active ? "#6b5326" : "#fffdf9",
                  color: active ? "#fffdf9" : "#2c2823",
                  borderRadius: 999,
                  padding: "7px 16px",
                  fontSize: 13,
                  fontWeight: active ? 600 : 400,
                  cursor: "pointer",
                }}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div style={{ textAlign: "center", fontSize: 12, color: "#665f56" }}>
          Vault: {memories.length} {memories.length === 1 ? "voce salvata" : "voci salvate"}
        </div>

        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === "user" ? "flex-end" : "stretch",
              maxWidth: m.role === "user" ? "82%" : "100%",
              backgroundColor: m.role === "user" ? "#e9e1d2" : "#fffdf9",
              border: "1px solid #e2dbd0",
              borderRadius: 16,
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {m.image && (
              <img
                src={m.image}
                alt="Immagine inviata"
                style={{
                  maxWidth: "100%",
                  maxHeight: 240,
                  borderRadius: 10,
                  objectFit: "cover",
                  border: "1px solid #dfd8ca",
                }}
              />
            )}
            <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.55 }}>
              {m.role === "assistant" ? formatDisplayText(m.content) : m.content}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                fontSize: 11,
                color: "#787066",
                flexWrap: "wrap",
              }}
            >
              <span>{m.time}</span>
              {m.role === "assistant" && (
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => speakText(m.id, m.content)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: speakingId === m.id ? "#6b5326" : "#4a443d",
                      cursor: "pointer",
                      padding: 0,
                      fontSize: 11,
                      fontWeight: speakingId === m.id ? 600 : 400,
                    }}
                  >
                    {speakingId === m.id ? "⏹ Stop" : "🔊 Ascolta"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, formatDisplayText(m.content))}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#4a443d",
                      cursor: "pointer",
                      padding: 0,
                      fontSize: 11,
                    }}
                  >
                    {copiedId === m.id ? "Copiato" : "Copia"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveMemory(formatDisplayText(m.content))}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#4a443d",
                      cursor: "pointer",
                      padding: 0,
                      fontSize: 11,
                    }}
                  >
                    + Salva nel Vault
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </main>

      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "10px 16px 18px",
          background:
            "linear-gradient(to top, rgba(247,244,237,0.98) 75%, rgba(247,244,237,0))",
        }}
      >
        <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {pendingImage && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img
                src={pendingImage}
                alt="Anteprima foto"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 10,
                  objectFit: "cover",
                  border: "1px solid #dfd8ca",
                }}
              />
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                style={{
                  border: "1px solid #dfd8ca",
                  backgroundColor: "#fffdf9",
                  borderRadius: 999,
                  padding: "4px 10px",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                ✕ Rimuovi foto
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            style={{
              display: "flex",
              gap: 6,
              alignItems: "center",
              backgroundColor: "#fffdf9",
              border: "1px solid #dfd8ca",
              borderRadius: 999,
              padding: "6px 8px 6px 10px",
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Allega foto o scatta"
              style={{
                border: "none",
                borderRadius: 999,
                width: 34,
                height: 34,
                backgroundColor: "#f1ece2",
                color: "#2c2823",
                fontSize: 15,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              📷
            </button>
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label="Detta messaggio a voce"
              style={{
                border: "none",
                borderRadius: 999,
                width: 34,
                height: 34,
                backgroundColor: listening ? "#b91c1c" : "#f1ece2",
                color: listening ? "#ffffff" : "#2c2823",
                fontSize: 15,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {listening ? "■" : "🎤"}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? "Sto ascoltando..."
                  : pendingImage
                  ? "Chiedi qualcosa sulla foto..."
                  : `Chiedi a Verno (${mode})...`
              }
              style={{
                flex: 1,
                minWidth: 0,
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: 14,
                color: "#2c2823",
              }}
            />
            <button
              type="submit"
              disabled={sending}
              style={{
                border: "none",
                borderRadius: 999,
                padding: "8px 14px",
                backgroundColor: sending ? "#d6cfc2" : "#dfd8ca",
                color: "#2c2823",
                fontSize: 13,
                fontWeight: 600,
                cursor: sending ? "default" : "pointer",
                flexShrink: 0,
              }}
            >
              {sending ? "..." : "Invia"}
            </button>
          </form>
        </div>
      </div>

      {vaultOpen && (
        <div
          onClick={() => setVaultOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(44,40,35,0.34)",
            zIndex: 50,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            padding: "60px 16px 20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 500,
              maxHeight: "calc(100dvh - 80px)",
              backgroundColor: "#faf8f4",
              border: "1px solid #e2dbd0",
              borderRadius: 20,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "16px 18px 12px",
                borderBottom: "1px solid #ece6da",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                Vault ({memories.length})
              </h2>
              <button
                type="button"
                onClick={() => setVaultOpen(false)}
                style={{
                  border: "1px solid #dfd8ca",
                  backgroundColor: "#fffdf9",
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
                padding: "14px 18px 20px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {memories.length === 0 ? (
                <div style={{ fontSize: 13, color: "#665f56" }}>
                  Nessuna voce salvata nel Vault.
                </div>
              ) : (
                memories.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: "#fffdf9",
                      border: "1px solid #e6e0d4",
                      borderRadius: 12,
                      padding: 12,
                      fontSize: 13,
                    }}
                  >
                    <div style={{ whiteSpace: "pre-wrap" }}>{item.text}</div>
                    <div style={{ fontSize: 11, color: "#787066", marginTop: 6 }}>
                      {item.createdAt}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {residenzaOpen && (
        <div
          onClick={() => setResidenzaOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(44,40,35,0.34)",
            zIndex: 50,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            padding: "60px 16px 20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 500,
              maxHeight: "calc(100dvh - 80px)",
              backgroundColor: "#faf8f4",
              border: "1px solid #e2dbd0",
              borderRadius: 20,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "16px 18px 12px",
                borderBottom: "1px solid #ece6da",
                backgroundColor: "#faf8f4",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "start",
                flexShrink: 0,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#7f5f24" }}>
                  ANTEPRIMA INFORMATIVA
                </div>
                <h2 style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 600 }}>
                  Residenza Verno
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setResidenzaOpen(false)}
                style={{
                  border: "1px solid #dfd8ca",
                  backgroundColor: "#fffdf9",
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
                padding: "14px 18px 24px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div
                  style={{
                    backgroundColor: "#fffdf9",
                    border: "1px solid #e6e0d4",
                    borderRadius: 14,
                    padding: 14,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600 }}>Trial Atelier</div>
                  <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>Attivo</div>
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#665f56" }}>
                    3 modalità, Vault locale, voce, foto e ricerca web live.
                  </p>
                </div>
                <div
                  style={{
                    backgroundColor: "#fffdf9",
                    border: "1px solid #b0893e",
                    borderRadius: 14,
                    padding: 14,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#7f5f24" }}>
                    Residenza
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>
                    In arrivo
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#665f56" }}>
                    Continuità d&apos;uso e supporto dedicato senza lock-in.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
