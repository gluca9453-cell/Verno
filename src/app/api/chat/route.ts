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
        let fullText = "";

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
                  fullText += delta;
                  controller.enqueue(encoder.encode(delta));
                }
              } catch {
                // ignora chunk SSE parziali o non JSON
              }
            }
          }

          // Pulizia leggera finale se necessario (senza riscrivere tutto a metà stream)
          const cleaned = cleanReply(fullText);
          if (cleaned.length < fullText.length && cleaned.length > 0) {
            // nessuna azione extra sul ReadableStream già inviato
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
