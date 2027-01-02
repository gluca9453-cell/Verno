"use client";

import React, { useEffect, useRef, useState } from "react";

type Mode = "Strategic" | "Creative" | "Clear";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
};

type VaultItem = {
  id: string;
  title: string;
  content: string;
  mode: Mode;
  createdAt: string;
};

const STORAGE_KEY_VAULT = "verno_vault_v1";
const STORAGE_KEY_MESSAGES = "verno_messages_v1";

function formatDisplayText(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ""))
    .trim();
}

function buildWhatsAppUrl(text: string): string {
  const clean = formatDisplayText(text).slice(0, 1500);
  return `[https://wa.me/?text=$](https://wa.me/?text=$){encodeURIComponent(clean)}`;
}

function buildSmsUrl(text: string): string {
  const clean = formatDisplayText(text).slice(0, 800);
  return `sms:?&body=${encodeURIComponent(clean)}`;
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("Strategic");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [vault, setVault] = useState<VaultItem[]>([]);
  const [showVault, setShowVault] = useState(false);

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedVault = localStorage.getItem(STORAGE_KEY_VAULT);
      if (savedVault) setVault(JSON.parse(savedVault) as VaultItem[]);
      const savedMsgs = localStorage.getItem(STORAGE_KEY_MESSAGES);
      if (savedMsgs) setMessages(JSON.parse(savedMsgs) as Message[]);
    } catch {
      // ignora errori di storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_VAULT, JSON.stringify(vault));
    } catch {
      // ignora
    }
  }, [vault]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages));
    } catch {
      // ignora
    }
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function nowTime(): string {
    return new Date().toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const userMsg: Message = {
      id: `${Date.now()}-u`,
      role: "user",
      content: trimmed,
      timestamp: nowTime(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      const replyText =
        data.reply || data.error || "Risposta non disponibile al momento.";

      const botMsg: Message = {
        id: `${Date.now()}-a`,
        role: "assistant",
        content: replyText,
        timestamp: nowTime(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: "assistant",
          content: "Errore di rete. Riprova tra poco.",
          timestamp: nowTime(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function toggleVoiceInput() {
    if (typeof window === "undefined" || sending || transcribing) return;
    setVoiceNotice(null);

    if (listening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setListening(false);
      return;
    }

    const hasMedia =
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    if (!hasMedia) {
      setVoiceNotice(
        "Registrazione microfono non supportata qui. Usa il microfono della tastiera."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mimeType = "";
      if (typeof MediaRecorder.isTypeSupported === "function") {
        if (MediaRecorder.isTypeSupported("audio/mp4")) mimeType = "audio/mp4";
        else if (MediaRecorder.isTypeSupported("audio/webm"))
          mimeType = "audio/webm";
      }

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/mp4",
        });
        audioChunksRef.current = [];

        if (blob.size < 200) {
          setVoiceNotice("Audio troppo corto, riprova.");
          return;
        }

        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice.m4a");
          const res = await fetch("/api/transcribe", {
            method: "POST",
            body: fd,
          });
          const data = (await res.json().catch(() => ({}))) as {
            text?: string;
            error?: string;
          };
          if (!res.ok || !data.text) {
            setVoiceNotice(
              data.error ||
                "Trascrizione non disponibile. Usa il microfono della tastiera."
            );
            return;
          }
          setInput((prev) => (prev ? `${prev} ${data.text}` : data.text!));
        } catch {
          setVoiceNotice("Errore di rete durante la trascrizione.");
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);
    } catch {
      setVoiceNotice("Permesso microfono negato o non disponibile.");
    }
  }

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(formatDisplayText(text));
    utter.lang = "it-IT";
    window.speechSynthesis.speak(utter);
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(formatDisplayText(text));
    } catch {
      // ignora
    }
  }

  function saveToVault(content: string) {
    const clean = formatDisplayText(content);
    const title = clean.slice(0, 40) || "Nota";
    const item: VaultItem = {
      id: `${Date.now()}`,
      title,
      content: clean,
      mode,
      createdAt: nowTime(),
    };
    setVault((prev) => [item, ...prev]);
  }

  return (
    <div className="min-h-screen bg-[#f6f3ed] text-[#1f1d1a] flex flex-col">
      <header className="sticky top-0 z-10 bg-[#f6f3ed]/95 backdrop-blur border-b border-[#e5dfd3] px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowVault((v) => !v)}
          className="px-3 py-1.5 rounded-full bg-white border border-[#dcd4c6] text-sm font-medium"
        >
          ● Vault ({vault.length})
        </button>

        <div className="flex items-center gap-1 bg-[#eae4d8] p-1 rounded-full text-xs">
          {(["Strategic", "Creative", "Clear"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 rounded-full ${
                mode === m ? "bg-[#1f1d1a] text-white" : "text-[#4a453e]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </header>

      {showVault ? (
        <main className="flex-1 p-4 space-y-3 max-w-2xl w-full mx-auto">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Vault ({vault.length} voci)</h2>
            <button
              type="button"
              onClick={() => setShowVault(false)}
              className="text-sm underline"
            >
              Torna alla chat
            </button>
          </div>
          {vault.length === 0 ? (
            <p className="text-sm text-[#6b655c]">Nessuna voce salvata.</p>
          ) : (
            vault.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#e5dfd3] rounded-2xl p-3 space-y-1"
              >
                <div className="text-xs text-[#6b655c]">
                  {item.mode} · {item.createdAt}
                </div>
                <div className="text-sm whitespace-pre-wrap">{item.content}</div>
              </div>
            ))
          )}
        </main>
      ) : (
        <main className="flex-1 p-4 space-y-3 max-w-2xl w-full mx-auto">
          <div className="text-center text-xs text-[#6b655c]">
            Vault: {vault.length} voci salvate
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 space-y-2 ${
                  msg.role === "user"
                    ? "bg-[#e7e0d3]"
                    : "bg-white border border-[#e5dfd3]"
                }`}
              >
                <div className="text-sm whitespace-pre-wrap">
                  {formatDisplayText(msg.content)}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6b655c]">
                  <span>{msg.timestamp}</span>
                  {msg.role === "assistant" && (
                    <>
                      <button
                        type="button"
                        onClick={() => speakText(msg.content)}
                      >
                        Ascolta
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(msg.content)}
                      >
                        Copia
                      </button>
                      <button
                        type="button"
                        onClick={() => saveToVault(msg.content)}
                      >
                        + Salva nel Vault
                      </button>
                      <a
                        href={buildWhatsAppUrl(msg.content)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-medium text-[#1f1d1a]"
                      >
                        WhatsApp
                      </a>
                      <a
                        href={buildSmsUrl(msg.content)}
                        className="underline font-medium text-[#1f1d1a]"
                      >
                        SMS
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </main>
      )}

      {voiceNotice && (
        <div className="px-4 pb-2 text-xs text-center text-[#8a3b12]">
          {voiceNotice}
        </div>
      )}

      <footer className="sticky bottom-0 bg-[#f6f3ed] border-t border-[#e5dfd3] p-3">
        <div className="max-w-2xl mx-auto flex items-center gap-2 bg-white border border-[#dcd4c6] rounded-full px-3 py-2">
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={sending || transcribing}
            className="text-sm px-2"
            title="Registra voce"
          >
            {listening ? "⏹" : transcribing ? "⏳" : "🎤"}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendMessage();
            }}
            placeholder={`Chiedi a Verno (${mode})`}
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={sendMessage}
            disabled={sending || !input.trim()}
            className="px-4 py-1.5 rounded-full bg-[#e7e0d3] text-sm font-medium disabled:opacity-50"
          >
            {sending ? "..." : "Invia"}
          </button>
        </div>
      </footer>
    </div>
  );
}
