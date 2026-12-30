"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import { Send, LogOut, Loader2, Plus, User, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const APP_NAME = "Verno";

const MOOD_PROMPTS = [
  { label: "Sereno", prompt: "Oggi mi sento abbastanza sereno, mi va solo di chiacchierare un po'." },
  { label: "Stanco", prompt: "Sono un po' stanco, aiutami a tenere le cose semplici." },
  { label: "Testa piena", prompt: "Ho la testa piena di pensieri, aiutami a fare ordine uno alla volta." },
  { label: "Da riordinare", prompt: "Voglio rimettere in ordine una cosa che mi pesa." },
];

function getGreeting(): { title: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      title: "Buongiorno",
      subtitle: "Com'è il tuo mood oggi? Prendiamola con calma.",
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      title: "Buon pomeriggio",
      subtitle: "Come sta andando la giornata? Ci sono, senza fretta.",
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      title: "Buonasera",
      subtitle: "Com'è andata oggi? Se vuoi, lasciamo qui un po' di peso.",
    };
  }
  return {
    title: "Pensieri serali",
    subtitle: "È tardi: buttiamo giù quello che hai in testa e chiudiamo il cerchio.",
  };
}

function VernoMark({ size = 36 }: { size?: number }) {
  const iconSize = Math.round(size * 0.58);
  return (
    <span
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        backgroundColor: "#f7f6f3",
        border: "1px solid #e6e3dc",
        color: "#18181b",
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
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5.2 8.2L12 17.6L18.8 8.2" />
        <path d="M8.8 14.4C10.8 16.2 13.8 16.1 16.4 13.8" />
        <circle cx="18.8" cy="8.2" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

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
  const greeting = getGreeting();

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
          backgroundColor: "#ffffff",
          color: "#18181b",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2 style={{ width: 22, height: 22 }} />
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
        backgroundColor: "#ffffff",
        color: "#18181b",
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
          backgroundColor: "rgba(255, 255, 255, 0.92)",
          backdropFilter: "blur(10px)",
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
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <VernoMark size={30} />
            <span style={{ fontSize: 15, fontWeight: 500, color: "#18181b" }}>{APP_NAME}</span>
          </div>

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
                color: "#27272a",
                backgroundColor: "#fafafa",
                border: "1px solid #e4e4e7",
                padding: "7px 12px",
                borderRadius: 999,
                opacity: sending || messages.length === 0 ? 0.4 : 1,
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
                backgroundColor: "#fafafa",
                border: "1px solid #e4e4e7",
                color: "#27272a",
              }}
            >
              <User style={{ width: 16, height: 16 }} />
            </button>
          </div>
        </div>

        {accountOpen && (
          <div
            style={{
              maxWidth: 672,
              width: "100%",
              margin: "10px auto 0",
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <div
              style={{
                width: 256,
                borderRadius: 16,
                border: "1px solid #e4e4e7",
                backgroundColor: "#ffffff",
                padding: 14,
                boxShadow: "0 12px 28px rgba(0,0,0,0.08)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 11,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "#71717a",
                      margin: 0,
                    }}
                  >
                    Account
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: "#18181b",
                      margin: "2px 0 0",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {userEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  aria-label="Chiudi menu"
                  style={{ background: "transparent", border: "none", color: "#71717a", padding: 2 }}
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
              margin: "auto 0",
              padding: "32px 12px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
            }}
          >
            <VernoMark size={52} />
            <h1
              style={{
                fontSize: 28,
                fontWeight: 400,
                letterSpacing: "-0.02em",
                color: "#18181b",
                margin: 0,
                fontFamily: 'Georgia, "Times New Roman", serif',
              }}
            >
              {greeting.title}
            </h1>
            <p
              style={{
                fontSize: 14,
                color: "#71717a",
                lineHeight: 1.55,
                margin: 0,
                maxWidth: 360,
              }}
            >
              {greeting.subtitle}
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 8,
                marginTop: 6,
              }}
            >
              {MOOD_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => sendMessage(item.prompt)}
                  disabled={sending}
                  style={{
                    fontSize: 12,
                    color: "#3f3f46",
                    backgroundColor: "#ffffff",
                    border: "1px solid #e4e4e7",
                    padding: "8px 14px",
                    borderRadius: 999,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              borderRadius: 18,
              padding: "12px 16px",
              fontSize: 14,
              lineHeight: 1.55,
              whiteSpace: "pre-wrap",
              maxWidth: "85%",
              ...(m.role === "user"
                ? { backgroundColor: "#18181b", color: "#ffffff", marginLeft: "auto" }
                : {
                    backgroundColor: "#f7f6f3",
                    border: "1px solid #eceae4",
                    color: "#18181b",
                    marginRight: "auto",
                  }),
            }}
          >
            {m.content}
          </div>
        ))}

        {sending && (
          <div
            style={{
              borderRadius: 18,
              backgroundColor: "#f7f6f3",
              border: "1px solid #eceae4",
              color: "#71717a",
              marginRight: "auto",
              padding: "12px 16px",
              fontSize: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Loader2 style={{ width: 16, height: 16 }} />
            Ti ascolto...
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
          backgroundColor: "rgba(255, 255, 255, 0.96)",
          backdropFilter: "blur(10px)",
          padding: "10px 16px 16px",
        }}
      >
        <div
          style={{
            maxWidth: 672,
            width: "100%",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#ffffff",
            border: "1px solid #e4e4e7",
            borderRadius: 24,
            padding: "6px 6px 6px 16px",
            boxShadow: "0 4px 16px rgba(0,0,0,0.04)",
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Com'è il tuo mood oggi?"
            style={{
              flex: 1,
              backgroundColor: "transparent",
              border: "none",
              padding: "8px 0",
              fontSize: 14,
              color: "#18181b",
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Invia messaggio"
            style={{
              backgroundColor: "#18181b",
              color: "#ffffff",
              width: 38,
              height: 38,
              borderRadius: 999,
              border: "none",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              opacity: sending || !input.trim() ? 0.35 : 1,
            }}
          >
            {sending ? <Loader2 style={{ width: 16, height: 16 }} /> : <Send style={{ width: 16, height: 16 }} />}
          </button>
        </div>
      </form>
    </div>
  );
}
