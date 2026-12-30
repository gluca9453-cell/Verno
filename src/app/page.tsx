"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import { Send, LogOut, Loader2, Plus, User, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const STARTER_PROMPTS = [
  "Aiutami a mettere in ordine le idee",
  "Spiegami una cosa in modo semplice",
  "Scriviamo un messaggio veloce",
];

export default function HomePage() {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadSession = async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user ?? null;
    setIsLoggedIn(Boolean(user));
    setUserEmail(user?.email ?? null);
    setSessionChecked(true);
  };

  useEffect(() => {
    loadSession();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setIsLoggedIn(Boolean(user));
      setUserEmail(user?.email ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const nextMessages: Message[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          model: "openai/gpt-4o-mini",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Errore durante la risposta.");

      setMessages([...nextMessages, { role: "assistant", content: data.reply || "" }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Errore imprevisto.");
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input);
  };

  const handleNewChat = () => {
    if (sending) return;
    setMessages([]);
    setInput("");
    setError(null);
  };

  const handleLogout = async () => {
    setAccountOpen(false);
    await supabase.auth.signOut();
    setMessages([]);
    setError(null);
  };

  if (!sessionChecked) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          backgroundColor: "#f3efe6",
          color: "#1f2a27",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2 style={{ width: 24, height: 24 }} />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <AuthForm onSuccess={loadSession} />;
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "linear-gradient(180deg, #f6f3ec 0%, #e9eee9 100%)",
        color: "#1f2a27",
        display: "flex",
        flexDirection: "column",
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif',
      }}
    >
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          borderBottom: "1px solid #d8dfd8",
          backgroundColor: "rgba(246, 243, 236, 0.92)",
          backdropFilter: "blur(8px)",
          padding: "12px 16px",
        }}
      >
        <div
          style={{
            maxWidth: 672,
            width: "100%",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span style={{ fontSize: 16, fontWeight: 600, color: "#1f2a27" }}>Spazio</span>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleNewChat}
              disabled={sending || messages.length === 0}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 500,
                color: "#1f2a27",
                backgroundColor: "#fcfbf7",
                border: "1px solid #cfd8d0",
                padding: "8px 12px",
                borderRadius: 999,
                opacity: sending || messages.length === 0 ? 0.45 : 1,
              }}
            >
              <Plus style={{ width: 14, height: 14 }} />
              Nuova chat
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Profilo e account"
              style={{
                display: "inline-flex",
                width: 36,
                height: 36,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                backgroundColor: "#fcfbf7",
                border: "1px solid #cfd8d0",
                color: "#3a4a45",
              }}
            >
              <User style={{ width: 16, height: 16 }} />
            </button>
          </div>
        </div>

        {accountOpen && (
          <div style={{ maxWidth: 672, width: "100%", margin: "10px auto 0", display: "flex", justifyContent: "flex-end" }}>
            <div
              style={{
                width: 256,
                borderRadius: 16,
                border: "1px solid #cfd8d0",
                backgroundColor: "#fcfbf7",
                padding: 14,
                boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64746e", margin: 0 }}>
                    Account
                  </p>
                  <p style={{ fontSize: 12, fontWeight: 500, color: "#1f2a27", margin: "2px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {userEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  aria-label="Chiudi menu"
                  style={{ background: "transparent", border: "none", color: "#64746e", padding: 2 }}
                >
                  <X style={{ width: 16, height: 16 }} />
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 500,
                  color: "#7f1d1d",
                  backgroundColor: "#fef2f2",
                  border: "1px solid #fecaca",
                  padding: "8px 12px",
                  borderRadius: 12,
                }}
              >
                <LogOut style={{ width: 14, height: 14 }} />
                Esci dall&apos;account
              </button>
            </div>
          </div>
        )}
      </header>

      <main
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "24px 16px",
          maxWidth: 672,
          width: "100%",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {messages.length === 0 && (
          <div
            style={{
              marginTop: 16,
              borderRadius: 24,
              border: "1px solid #d8dfd8",
              backgroundColor: "rgba(252, 251, 247, 0.92)",
              padding: 24,
              textAlign: "center",
              boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
            }}
          >
            <h1 style={{ fontSize: 20, fontWeight: 600, color: "#1f2a27", margin: "0 0 6px" }}>
              Ciao, come stai?
            </h1>
            <p style={{ fontSize: 14, color: "#586862", lineHeight: 1.5, margin: "0 0 16px" }}>
              Sono qui, senza fretta. Dimmi pure cosa hai in mente o scegli uno spunto.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={sending}
                  style={{
                    fontSize: 12,
                    color: "#24332e",
                    backgroundColor: "#f1f4f0",
                    border: "1px solid #cfd8d0",
                    padding: "8px 14px",
                    borderRadius: 999,
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              borderRadius: 16,
              padding: "12px 16px",
              fontSize: 14,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              maxWidth: "85%",
              ...(m.role === "user"
                ? { backgroundColor: "#2f5d56", color: "#f7f5ef", marginLeft: "auto" }
                : { backgroundColor: "#fcfbf7", border: "1px solid #d8dfd8", color: "#1f2a27", marginRight: "auto" }),
            }}
          >
            {m.content}
          </div>
        ))}

        {sending && (
          <div
            style={{
              borderRadius: 16,
              backgroundColor: "#fcfbf7",
              border: "1px solid #d8dfd8",
              color: "#586862",
              marginRight: "auto",
              padding: "12px 16px",
              fontSize: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Loader2 style={{ width: 16, height: 16 }} />
            Sto pensando...
          </div>
        )}

        {error && (
          <p
            style={{
              fontSize: 12,
              color: "#92400e",
              backgroundColor: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 12,
              padding: "10px 14px",
              margin: 0,
            }}
          >
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </main>

      <form
        onSubmit={handleSend}
        style={{
          position: "sticky",
          bottom: 0,
          borderTop: "1px solid #d8dfd8",
          backgroundColor: "rgba(246, 243, 236, 0.96)",
          backdropFilter: "blur(8px)",
          padding: "12px 16px",
        }}
      >
        <div style={{ maxWidth: 672, width: "100%", margin: "0 auto", display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Scrivi un messaggio..."
            style={{
              flex: 1,
              backgroundColor: "#fcfbf7",
              border: "1px solid #cfd8d0",
              borderRadius: 16,
              padding: "12px 16px",
              fontSize: 14,
              color: "#1f2a27",
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Invia messaggio"
            style={{
              backgroundColor: "#2f5d56",
              color: "#f7f5ef",
              height: 44,
              padding: "0 16px",
              borderRadius: 16,
              border: "none",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              opacity: sending || !input.trim() ? 0.45 : 1,
            }}
          >
            {sending ? <Loader2 style={{ width: 16, height: 16 }} /> : <Send style={{ width: 16, height: 16 }} />}
          </button>
        </div>
      </form>
    </div>
  );
}
