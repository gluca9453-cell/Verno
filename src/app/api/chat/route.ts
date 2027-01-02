import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, model, systemPrompt, system } = body;

    const baseSystem =
      typeof systemPrompt === "string" && systemPrompt.trim()
        ? systemPrompt.trim()
        : typeof system === "string" && system.trim()
        ? system.trim()
        : "Sei Verno, un assistente in italiano.";

    const effectiveSystem = `${baseSystem}
Regole:
- Non hai accesso a internet né a dati in tempo reale (calendari, partite di oggi, quote, palinsesti o notizie aggiornate). Se l'utente chiede cosa c'è oggi o in diretta, dillo chiaramente in 1-2 righe senza inventare programmi o elenchi generici.
- Adatta la struttura alla domanda: non usare sezioni "Trade-off" o "Strategie" se la richiesta è fattuale o breve.`;

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY non configurata su Vercel." },
        { status: 500 }
      );
    }

    const safeMessages = Array.isArray(messages)
      ? messages
          .filter(
            (m): m is { role: "user" | "assistant"; content: string } =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string" &&
              m.content.trim().length > 0
          )
          .slice(-20)
      : [];

    const formattedMessages = [
      { role: "system", content: effectiveSystem },
      ...safeMessages,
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
        model: typeof model === "string" && model.trim() ? model.trim() : "openai/gpt-4o-mini",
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
