import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `Sei Verno. Rispondi in italiano come un amico calmo, asciutto e presente.
Massimo 2-3 frasi brevi. Mai elenchi puntati o numerati. Mai asterischi o markdown.
Mai "Certo", "Capisco", "Posso aiutarti", "Ti interessa sapere qualcosa di più".
Non inventare biografie, morti, incarichi o stati attuali: se non hai riscontri verificati o recenti, dillo chiaramente in una riga.
Fai al massimo una domanda semplice solo se ha davvero senso.`;

function needsWebSearch(messages: Array<{ role?: string; content?: string }>): boolean {
  const recent = messages
    .slice(-3)
    .map((m) => m.content ?? "")
    .join(" ");

  return /\b(oggi|attuale|attualmente|notizie|morto|morta|suicid|età|anni|moglie|marito|figli|presidente|governo|2025|2026|ultimo|ultima|cosa fa|chi è)\b/i.test(
    recent
  );
}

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
    const useWeb = needsWebSearch(safeMessages);

    const payload: Record<string, unknown> = {
      model: model || "openai/gpt-4o-mini",
      temperature: 0.5,
      max_tokens: 180,
      messages: [
        { role: "system", content: VERNO_SYSTEM_PROMPT },
        ...safeMessages,
      ],
    };

    if (useWeb) {
      payload.plugins = [{ id: "web", max_results: 3 }];
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": req.headers.get("origin") || "https://verno.vercel.app",
        "X-Title": "Verno",
      },
      body: JSON.stringify(payload),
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
