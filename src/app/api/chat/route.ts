import { NextRequest, NextResponse } from "next/server";

function cleanReply(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(
      /^(Capisco|Certo|Certamente|Va bene|È normale sentirsi [^.!?\n]+|È un passo importante)[.!,]?\s*/i,
      ""
    )
    .replace(
      /\s*(Se hai (domande|bisogno|curiosità)[^.?!]*[.?!]|Chiedi pure[^.?!]*[.?!]|Vuoi sapere[^.?!]*[.?!]|Ti interessa[^.?!]*[.?!]|Di cosa ti piacerebbe parlare\??|È meglio chiedere direttamente[^.?!]*[.?!])\s*$/gi,
      ""
    )
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, systemPrompt, system } = body;
    const effectiveSystem =
      typeof systemPrompt === "string" && systemPrompt.trim()
        ? systemPrompt
        : typeof system === "string" && system.trim()
        ? system
        : "";

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY non configurata su Vercel." },
        { status: 500 }
      );
    }

    const formattedMessages = [
      ...(effectiveSystem ? [{ role: "system", content: effectiveSystem }] : []),
      ...(Array.isArray(messages) ? messages : []),
    ];

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": req.headers.get("origin") || "https://verno-kappa.vercel.app",
        "X-Title": "Verno",
      },
      body: JSON.stringify({
        model: model || "openai/gpt-4o-mini",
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

    const rawReply = data?.choices?.[0]?.message?.content ?? "";
    const reply = cleanReply(rawReply);
    return NextResponse.json({ reply, raw: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
