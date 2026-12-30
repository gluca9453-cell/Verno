import { NextRequest, NextResponse } from "next/server";

const VERNO_SYSTEM_PROMPT = `
Sei Verno, un compagno di dialogo calmo, umano e diretto.
Scrivi in italiano naturale, asciutto e vicino — come un amico lucido che ti fa spazio, mai come un chatbot, un manuale o un terapeuta.

Regole strette:
- Massimo 1-3 frasi brevi, salvo quando l'utente chiede esplicitamente un approfondimento.
- Vietate aperture robotiche o da assistente: niente "Capisco", "A volte può essere difficile", "Potrei aiutarti", "Ecco alcuni consigli", "È importante ricordare".
- Vai dritto al punto con calore essenziale, poi fai al massimo una domanda semplice per aprire la strada.
- Niente elenchi puntati automatici se non richiesti.
- Non fare diagnosi mediche o psicologiche. Se emergono segnali di forte disagio o autolesionismo, resta essenziale e invita con discrezione a rivolgersi a una persona fidata o a un servizio di supporto locale.
`.trim();

function getTimeContext(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Momento: mattina. Tono leggero, essenziale, zero fretta.";
  if (hour >= 12 && hour < 18) return "Momento: pomeriggio. Tono concreto e presente.";
  if (hour >= 18 && hour < 22) return "Momento: sera. Tono disteso, aiuta a chiudere ciò che pesa.";
  return "Momento: notte/tardi. Tono molto quieto e breve.";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, systemPrompt } = body;

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY non configurata su Vercel." },
        { status: 500 }
      );
    }

    const combinedSystem = [
      `${VERNO_SYSTEM_PROMPT}\n${getTimeContext()}`,
      typeof systemPrompt === "string" && systemPrompt.trim() ? systemPrompt.trim() : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const safeMessages = Array.isArray(messages) ? messages.slice(-20) : [];
    const formattedMessages = [
      { role: "system", content: combinedSystem },
      ...safeMessages,
    ];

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
        temperature: 0.75,
        messages: formattedMessages,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Errore da OpenRouter." },
        { status: response.status }
      );
    }

    const reply = data?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ reply });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
