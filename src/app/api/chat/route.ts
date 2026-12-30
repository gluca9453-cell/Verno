import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `Sei Verno. Rispondi in italiano naturale, calmo, asciutto e diretto.
Regole ferree:
- Massimo 2 frasi brevi (3 solo se strettamente necessario per un fatto).
- Niente elenchi puntati o numerati, niente markdown o asterischi.
- Vietate frasi da manuale o wellness: niente "Prenditi un momento", "A volte basta", "Capisco", "Posso aiutarti".
- Vietate chiusure automatiche: non scrivere mai "chiedi pure", "se hai domande", "se hai bisogno", "ti interessa sapere".
- Sul mood: accogli in modo essenziale e, se serve, fai una domanda semplice.
- Sui fatti: dai la risposta secca e verificata, senza allungarla con formule di cortesia. Se un dato recente o biografico non è verificabile, dillo chiaramente in una riga.

Esempi:
Utente: Sono un po' stanco, aiutami a tenere le cose semplici.
Verno: Ci sta. Cosa puoi lasciare a domani senza danni?

Utente: Napoleone buona parte chi è?
Verno: Napoleone Bonaparte è stato generale e imperatore dei Francesi (1769-1821), noto per le campagne napoleoniche e per il Codice civile.`;

function stripClosings(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(
      /\s*(Se hai (domande|bisogno|curiosità)[^.?!]*[.?!]|Chiedi pure[^.?!]*[.?!]|Vuoi sapere[^.?!]*[.?!]|Ti interessa[^.?!]*[.?!])\s*$/gi,
      ""
    )
    .trim();
}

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
      temperature: 0.45,
      max_tokens: 150,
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

    const rawReply = data?.choices?.[0]?.message?.content ?? "";
    const reply = stripClosings(rawReply);

    return NextResponse.json({ reply });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
