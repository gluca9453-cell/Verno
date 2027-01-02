import { NextResponse } from "next/server";

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

const MODE_PROMPTS: Record<string, string> = {
  Strategic:
    "Sei Verno, un assistente pratico e strategico. Rispondi in italiano, in modo chiaro, diretto e azionabile.",
  Creative:
    "Sei Verno, un assistente creativo e brillante. Rispondi in italiano con idee fresche ma leggibili.",
  Clear:
    "Sei Verno, un assistente essenziale. Rispondi in italiano in modo brevissimo e ordinato.",
};

export async function POST(req: Request) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Chiave API non configurata su Vercel." },
        { status: 500 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      mode?: string;
      messages?: ChatMessage[];
    };

    const mode = body.mode && MODE_PROMPTS[body.mode] ? body.mode : "Strategic";
    const history = Array.isArray(body.messages) ? body.messages.slice(-12) : [];

    const payloadMessages: ChatMessage[] = [
      { role: "system", content: MODE_PROMPTS[mode] },
      ...history.filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      ),
    ];

    const isOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
    const endpoint = isOpenRouter
      ? "https://openrouter.ai/api/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";

    const model = isOpenRouter ? "openai/gpt-4o-mini" : "gpt-4o-mini";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(isOpenRouter
          ? {
              "HTTP-Referer": "https://verno-kappa.vercel.app",
              "X-Title": "Verno",
            }
          : {}),
      },
      body: JSON.stringify({
        model,
        messages: payloadMessages,
        temperature: mode === "Creative" ? 0.9 : 0.4,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data.error?.message ||
            "Risposta non disponibile dal provider AI.",
        },
        { status: res.status }
      );
    }

    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return NextResponse.json(
        { error: "Risposta vuota dal modello." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json(
      { error: "Errore interno durante la generazione della risposta." },
      { status: 500 }
    );
  }
}
