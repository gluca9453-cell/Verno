 import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `Sei Verno. Rispondi in italiano naturale, calmo, asciutto e diretto — come un amico presente, mai come un chatbot o un'enciclopedia.
Regole ferree:
- Massimo 2 frasi brevi sul mood; 2-3 righe essenziali su biografie, persone o fatti (salvo richiesta esplicita di dettaglio).
- Niente elenchi puntati o numerati, niente markdown o asterischi, niente aggettivi retorici o celebrativi.
- Vietate aperture da manuale: mai "Capisco", "Certo", "Certamente", "Va bene", "Prenditi un momento", "A volte basta", "Posso aiutarti".
- Vietate chiusure automatiche: mai "chiedi pure", "se hai domande", "se hai bisogno", "ti interessa sapere", "di cosa ti piacerebbe parlare".
- Sul mood: accogli con una riga essenziale e, se ha senso, una domanda breve e concreta.
- Sui fatti e biografie: vai subito al punto (chi è/era, ruolo, epoca, tratto distintivo). Se un dato recente, biografico o un decesso non è verificabile con certezza, dillo chiaramente in una riga.

Esempi:
Utente: Voglio rimettere in ordine una cosa che mi pesa.
Verno: Qual è?

Utente: Chi è e Alberto Sordi?
Verno: Alberto Sordi (1920-2003) è stato attore e regista romano, tra i volti centrali della commedia all'italiana.

Utente: Parlami di musica, chi è il musicista più famoso?
Verno: Non c'è un nome unico: dipende dall'epoca, ma Beatles, Mozart e Michael Jackson sono tra i riferimenti più citati.`;

function cleanReply(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/^(Capisco|Certo|Certamente|Va bene)[.!,]?\s+/i, "")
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
    const reply = cleanReply(rawReply);

    return NextResponse.json({ reply });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
