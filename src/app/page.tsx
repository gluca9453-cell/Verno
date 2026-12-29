"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import { Send, LogOut, Loader2 } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function HomePage() {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const nextMessages: Message[] = [...messages, { role: "user", content: input.trim() }];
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

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMessages([]);
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <AuthForm onSuccess={loadSession} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold">Verno</h1>
          <p className="text-xs text-slate-400">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-lg"
        >
          <LogOut className="h-3.5 w-3.5" />
          Esci
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-3 max-w-2xl w-full mx-auto">
        {messages.length === 0 && (
          <p className="text-sm text-slate-400 text-center mt-10">
            Scrivi un messaggio per iniziare a chatare con Verno.
          </p>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
              m.role === "user"
                ? "bg-indigo-600 text-white ml-auto max-w-[85%]"
                : "bg-slate-900 border border-slate-800 text-slate-100 mr-auto max-w-[85%]"
            }`}
          >
            {m.content}
          </div>
        ))}

        {error && <p className="text-xs text-amber-400">{error}</p>}
      </main>

      <form
        onSubmit={handleSend}
        className="border-t border-slate-800 p-3 flex gap-2 max-w-2xl w-full mx-auto"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Scrivi a Verno..."
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={sending}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 rounded-xl flex items-center justify-center"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
