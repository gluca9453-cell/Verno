"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import { Send, LogOut, Loader2, Plus, Sparkles } from "lucide-react";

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

      setMessages([
        ...nextMessages,
        { role: "assistant", content: data.reply || "" },
      ]);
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
    await supabase.auth.signOut();
    setMessages([]);
    setError(null);
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <AuthForm onSuccess={loadSession} />;
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur px-4 py-3">
        <div className="max-w-2xl w-full mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight">Verno</h1>
            <p className="text-xs text-slate-400 truncate">{userEmail}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleNewChat}
              disabled={sending || messages.length === 0}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800 disabled:opacity-40 bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuova chat
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Esci
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-5 space-y-3.5 max-w-2xl w-full mx-auto">
        {messages.length === 0 && (
          <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 text-center space-y-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-slate-100">
                Ciao, come stai?
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Sono qui, senza fretta. Dimmi pure cosa hai in mente o scegli uno spunto qui sotto.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={sending}
                  className="text-xs text-slate-200 bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 px-3 py-2 rounded-full transition"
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
                ? "bg-indigo-600 text-white ml-auto max-w-[85%] shadow-sm"
                : "bg-slate-900 border border-slate-800 text-slate-100 mr-auto max-w-[85%]"
            }`}
          >
            {m.content}
          </div>
        ))}

        {sending && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 mr-auto px-4 py-3 text-sm flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            Verno sta pensando...
          </div>
        )}

        {error && (
          <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/50 rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </main>

      <form
        onSubmit={handleSend}
        className="sticky bottom-0 border-t border-slate-800/80 bg-slate-950/95 backdrop-blur px-4 py-3"
      >
        <div className="max-w-2xl w-full mx-auto flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Scrivi a Verno..."
            className="flex-1 bg-slate-900 border border-slate-700 focus:border-indigo-500 focus:outline-none rounded-2xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Invia messaggio"
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white h-11 px-4 rounded-2xl flex items-center justify-center shrink-0 transition"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
