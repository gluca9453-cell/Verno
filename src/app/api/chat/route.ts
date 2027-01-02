"use client";

import { useEffect, useState } from "react";

type Mode = "Chiaro" | "Strategico" | "Creativo";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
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

const STORAGE_MEMORIES_KEY = "verno_vault_memories_v1";

export default function Home() {
  const [mode, setMode] = useState<Mode>("Strategico");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [residenzaOpen, setResidenzaOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MEMORIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemoryItem[];
        if (Array.isArray(parsed)) setMemories(parsed);
      }
    } catch {
      // ignora errori di storage su browser restrittivi
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORIES_KEY, JSON.stringify(memories));
    } catch {
      // ignora errori di storage
    }
  }, [memories]);

  function handleNewChat() {
    setMessages([]);
    setInput("");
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
    if (!text || sending) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      time: formatTime(),
    };

    const assistantId = `a-${Date.now()}`;
    const nextMessages = [...messages, userMsg];
    setMessages([
      ...nextMessages,
      { id: assistantId, role: "assistant", content: "", time: formatTime() },
    ]);
    setInput("");
    setSending(true);

    const modeHint =
      mode === "Chiaro"
        ? "Rispondi in modo chiaro, diretto ed essenziale."
        : mode === "Creativo"
        ? "Rispondi con idee originali, concrete e fuori dagli schemi."
        : "Rispondi in modo strategico, evidenziando priorità, trade-off e passi pratici.";

    const memoryBlock =
      memories.length > 0
        ? `\nContesto dal Vault dell'utente:\n${memories.map((m) => `- ${m.text}`).join("\n")}`
        : "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemPrompt: `Sei Verno. ${modeHint}${memoryBlock}`,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) {
        const rawText = await res.text().catch(() => "");
        let detail = rawText;
        try {
          const parsed = JSON.parse(rawText) as { error?: string };
          if (parsed?.error) detail = parsed.error;
        } catch {
          // non era JSON, teniamo rawText
        }
        throw new Error(`HTTP ${res.status}: ${detail || "Errore dal server"}`);
      }

      if (!res.body) {
        const plain = await res.text();
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: plain } : m))
        );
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
          padding: "16px 16px 110px",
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
            <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.55 }}>
              {m.content}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                fontSize: 11,
                color: "#787066",
              }}
            >
              <span>{m.time}</span>
              {m.role === "assistant" && (
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.content)}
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
                    onClick={() => handleSaveMemory(m.content)}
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
            "linear-gradient(to top, rgba(247,244,237,0.98) 70%, rgba(247,244,237,0))",
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          style={{
            maxWidth: 760,
            margin: "0 auto",
            display: "flex",
            gap: 8,
            backgroundColor: "#fffdf9",
            border: "1px solid #dfd8ca",
            borderRadius: 999,
            padding: "6px 8px 6px 16px",
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Chiedi a Verno (${mode})...`}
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
              padding: "8px 16px",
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
                    3 modalità, Vault locale, export .md/.json e anteprima import.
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

              <div
                style={{
                  backgroundColor: "#fffdf9",
                  border: "1px solid #e6e0d4",
                  borderRadius: 14,
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  fontSize: 12,
                  color: "#4a443d",
                  lineHeight: 1.5,
                }}
              >
                <div>
                  <strong>Trial Atelier (Attivo ora):</strong> 3 modalità, chat e Memory
                  Vault locale (export <code>.md</code>/<code>.json</code>, import con
                  anteprima, <em>Unisci</em>/<em>Sostituisci</em>) senza costi né checkout
                  attivo.
                </div>
                <div>
                  <strong>Cosa cambierà con Residenza (In arrivo):</strong> eventuali quote,
                  regole di rinnovo/recesso o continuità verranno dichiarate prima. Il
                  Trial non si converte in automatico in un addebito e il Vault resta
                  sempre esportabile.
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#f3efe6",
                  border: "1px solid #e2dbd0",
                  borderRadius: 14,
                  padding: 12,
                  fontSize: 12,
                }}
              >
                <strong>Sovranità dei dati:</strong> nessun checkout attivo. Hai{" "}
                {memories.length} voci salvate e sempre esportabili.
              </div>

              <div
                style={{
                  backgroundColor: "#faf8f4",
                  border: "1px dashed #dfd8ca",
                  borderRadius: 14,
                  padding: 12,
                  fontSize: 12,
                  color: "#665f56",
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ color: "#2c2823" }}>
                  Strumenti &amp; formati (roadmap):
                </strong>{" "}
                non ancora attivi nel core. <em>PDF → JPG</em> è il prossimo modulo
                testabile nel browser; scansione documenti, <em>AutoCAD</em> (
                <code>.dwg</code>/<code>.dxf</code>) e <em>Photoshop</em> (
                <code>.psd</code>) richiedono strumenti o pipeline dedicate.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
