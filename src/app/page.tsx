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

function BrandLogo() {
  return (
    <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#2f5d56] text-[#f7f5ef] shadow-sm">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M5 13.5c2.2-4.2 5.4-6.5 7-6.5s4.8 2.3 7 6.5c-2.2 2.4-4.6 3.5-7 3.5s-4.8-1.1-7-3.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="1.8" fill="currentColor" />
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
      <div className="min-h-dvh bg-[#f3efe6] text-[#1f2a27] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#2f5d56]" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <AuthForm onSuccess={loadSession} />;
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#f6f3ec] to-[#e9eee9] text-[#1f2a27] flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[#d8dfd8] bg-[#f6f3ec]/90 backdrop-blur px-4 py-3">
        <div className="max-w-2xl w-full mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo />
            <span className="text-base font-semibold tracking-tight text-[#1f2a27]">
              Spazio
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleNewChat}
              disabled={sending || messages.length === 0}
              className="flex items-center gap-1.5 text-xs font-medium text-[#1f2a27] bg-[#fcfbf7] hover:bg-[#eef2ee] disabled:opacity-40 border border-[#cfd8d0] px-3 py-2 rounded-full transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuova chat
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Profilo e account"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fcfbf7] hover:bg-[#eef2ee] border border-[#cfd8d0] text-[#3a4a45] transition"
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>

        {accountOpen && (
          <div className="max-w-2xl w-full mx-auto mt-2.5 flex justify-end">
            <div className="w-64 rounded-2xl border border-[#cfd8d0] bg-[#fcfbf7] p-3.5 shadow-md space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-[#64746e]">Account</p>
                  <p className="text-xs font-medium text-[#1f2a27] truncate">{userEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  aria-label="Chiudi menu"
                  className="text-[#64746e] hover:text-[#1f2a27] p-0.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 text-xs font-medium text-[#7f1d1d] bg-[#fef2f2] hover:bg-[#fee2e2] border border-[#fecaca] py-2 rounded-xl transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                Esci dall&apos;account
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6 space-y-3.5 max-w-2xl w-full mx-auto">
        {messages.length === 0 && (
          <div className="mt-4 rounded-3xl border border-[#d8dfd8] bg-[#fcfbf7]/90 p-6 text-center space-y-4 shadow-sm">
            <div className="flex justify-center">
              <BrandLogo />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold text-[#1f2a27]">Ciao, come stai?</h1>
              <p className="text-sm text-[#586862] leading-relaxed">
                Sono qui, senza fretta. Dimmi pure cosa hai in mente o scegli uno spunto.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={sending}
                  className="text-xs text-[#24332e] bg-[#f1f4f0] hover:bg-[#e3eae3] border border-[#cfd8d0] px-3.5 py-2 rounded-full transition"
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
            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
              m.role === "user"
                ? "bg-[#2f5d56] text-[#f7f5ef] ml-auto max-w-[85%] shadow-sm"
                : "bg-[#fcfbf7] border border-[#d8dfd8] text-[#1f2a27] mr-auto max-w-[85%]"
            }`}
          >
            {m.content}
          </div>
        ))}

        {sending && (
          <div className="rounded-2xl bg-[#fcfbf7] border border-[#d8dfd8] text-[#586862] mr-auto px-4 py-3 text-sm flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#2f5d56]" />
            Sto pensando...
          </div>
        )}

        {error && (
          <p className="text-xs text-[#92400e] bg-[#fffbeb] border border-[#fde68a] rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </main>

      <form
        onSubmit={handleSend}
        className="sticky bottom-0 border-t border-[#d8dfd8] bg-[#f6f3ec]/95 backdrop-blur px-4 py-3"
      >
        <div className="max-w-2xl w-full mx-auto flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Scrivi un messaggio..."
            className="flex-1 bg-[#fcfbf7] border border-[#cfd8d0] focus:border-[#2f5d56] focus:outline-none rounded-2xl px-4 py-3 text-sm text-[#1f2a27] placeholder:text-[#73827c]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Invia messaggio"
            className="bg-[#2f5d56] hover:bg-[#254b45] disabled:opacity-40 text-[#f7f5ef] h-11 px-4 rounded-2xl flex items-center justify-center shrink-0 transition"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
