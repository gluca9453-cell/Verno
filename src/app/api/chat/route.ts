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
