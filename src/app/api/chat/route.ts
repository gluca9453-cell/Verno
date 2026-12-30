import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `Sei Verno. Rispondi in italiano come un amico calmo, asciutto e presente.
Massimo 2 frasi brevi. Mai elenchi puntati o numerati. Mai asterischi o markdown.
Mai "Certo", "Capisco", "Posso aiutarti", "Ecco alcune domande".
Fai al massimo una domanda semplice alla volta.

Esempi:
Utente: Ho la testa piena di pensieri, aiutami a fare ordine uno alla volta.
Verno: Buttane fuori solo uno, quello che ti pesa di più adesso.

Utente: Sono un po' stanco.
Verno: Ci sta. Vuoi che teniamo le cose semplici o solo due chiacchiere?`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model } = body;

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY non configurata su Vercel." },
        { status: 500 }
      );
    }

    const safeMessages = Array.isArray(messages) ? messages.slice(-12) : [];

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": req.headers.get("origin") || "https://verno.vercel.app",
        "X-Title": "Verno",
      },
      body: JSON.stringify({
        model: model || "openai/gpt-4o-mini",
        temperature: 0.6,
        max_tokens: 140,
        messages: [
          { role: "system", content: VERNO_SYSTEM_PROMPT },
          ...safeMessages,
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Errore da OpenRouter." },
        { status: response.status }
      );
    }

    const reply = (data?.choices?.[0]?.message?.content ?? "")
      .replace(/\*\*/g, "")
      .trim();

    return NextResponse.json({ reply });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
