import { NextRequest, NextResponse } from "next/server";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
  image?: string; // data URL base64 (es. data:image/jpeg;base64,...)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, systemPrompt, system } = body;

    const baseSystem =
      typeof systemPrompt === "string" && systemPrompt.trim()
        ? systemPrompt.trim()
        : typeof system === "string" && system.trim()
        ? system.trim()
        : "Sei Verno, un assistente AI completo in italiano.";

    const today = new Date().toLocaleDateString("it-IT", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const effectiveSystem = `${baseSystem}
Data odierna: ${today}.
Capacità e regole:
- Notizie, partite di oggi, orari, meteo o dati aggiornati: usa i risultati web in tempo reale e rispondi in modo diretto.
- Foto e immagini: descrivi con precisione ciò che vedi, identifica oggetti/testi/documenti/problemi nelle foto e rispondi alla domanda dell'utente.
- Matematica, fisica, logica e guide pratiche ("come si fa..."): mostra i passaggi chiari e ordinati fino alla soluzione finale.
- Fatti storici, scrittura, idee e programmazione: rispondi in modo completo, accurato e ben leggibile.
- Non usare intestazioni Markdown con # né grassetti **; usa frasi chiare ed elenchi semplici con trattino (-) o numeri.`;

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY non configurata su Vercel." },
        { status: 500 }
      );
    }

    const safeMessages = Array.isArray(messages)
      ? (messages as IncomingMessage[])
          .filter(
            (m) =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              ((typeof m.content === "string" && m.content.trim().length > 0) ||
                (typeof m.image === "string" && m.image.startsWith("data:image/")))
          )
          .slice(-20)
          .map((m) => {
            if (m.role === "user" && typeof m.image === "string" && m.image.startsWith("data:image/")) {
              return {
                role: "user" as const,
                content: [
                  {
                    type: "text" as const,
                    text: m.content?.trim() || "Analizza questa immagine e dimmi cosa vedi in modo chiaro.",
                  },
                  {
                    type: "image_url" as const,
                    image_url: { url: m.image },
                  },
                ],
              };
            }
            return {
              role: m.role,
              content: m.content,
            };
          })
      : [];

    const formattedMessages = [
      { role: "system", content: effectiveSystem },
      ...safeMessages,
    ];

    const selectedModel =
      typeof model === "string" && model.trim()
        ? model.trim()
        : "openai/gpt-4o-mini:online";

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": req.headers.get("origin") || "https://verno-kappa.vercel.app",
        "X-Title": "Verno",
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: formattedMessages,
        temperature: 0.3,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const errData = await response.json().catch(() => null);
      return NextResponse.json(
        { error: errData?.error?.message || "Errore da OpenRouter." },
        { status: response.status || 500 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body!.getReader();
        let buffer = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith("data:")) continue;

              const payload = trimmed.slice(5).trim();
              if (payload === "[DONE]") continue;

              try {
                const parsed = JSON.parse(payload);
                const delta = parsed?.choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta.length > 0) {
                  controller.enqueue(encoder.encode(delta));
                }
              } catch {
                // ignora chunk SSE parziali o non JSON
              }
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        } finally {
          reader.releaseLock();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore interno del server." },
      { status: 500 }
    );
  }
}
