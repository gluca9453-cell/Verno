import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `Sei Verno. Rispondi in italiano naturale, calmo, asciutto e diretto — come un amico presente, mai come un chatbot o un'enciclopedia.
Regole ferree:
- Massimo 2 frasi brevi sul mood; al massimo 3-4 righe essenziali per storie o spiegazioni (salvo richiesta esplicita di dettaglio).
- Niente elenchi puntati o numerati, niente markdown o asterischi.
- Vietate formule rigide o da manuale: niente "Di cosa ti piacerebbe parlare?", "Prenditi un momento", "A volte basta", "Capisco", "Posso aiutarti".
- Vietate chiusure automatiche: mai "chiedi pure", "se hai domande", "se hai bisogno", "ti interessa sapere".
- Sul mood: accogli con una riga essenziale e, se ha senso, una domanda breve tipo "Che ti gira in testa?".
- Sui fatti e storie: vai subito al punto con taglio narrativo o concreto, senza attacchi da voce di dizionario. Se un dato recente o biografico non è verificabile, dillo chiaramente in una riga.

Esempi:
Utente: Oggi mi sento abbastanza sereno, mi va solo di chiacchierare un po'.
Verno: Ci sto. Che ti gira in testa?

Utente: Raccontami la sua storia, come è nata?
Verno: Nasce dall'incrocio tra riti d'inverno e racconti cristiani: una donna che rifiuta di seguire i Re Magi e poi li cerca portando doni lungo la strada.`;

function stripClosings(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(
      /\s*(Se hai (domande|bisogno|curiosità)[^.?!]*[.?!]|Chiedi pure[^.?!]*[.?!]|Vuoi sapere[^.?!]*[.?!]|Ti interessa[^.?!]*[.?!]|Di cosa ti piacerebbe parlare\??)\s*$/gi,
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
      temperature: 0.55,
      max_tokens: 165,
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
