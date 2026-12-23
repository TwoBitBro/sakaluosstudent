export type SpeechRecognitionResultLike = {
  0?: { transcript?: string };
  isFinal: boolean;
};

export function composeVoiceTranscript(
  baseText: string,
  results: ArrayLike<SpeechRecognitionResultLike>,
): string {
  const finalParts: string[] = [];
  const interimParts: string[] = [];

  for (let index = 0; index < results.length; index += 1) {
    const transcript = results[index]?.[0]?.transcript;
    if (!transcript) continue;
    (results[index].isFinal ? finalParts : interimParts).push(transcript);
  }

  const recognizedText = [...finalParts, ...interimParts]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return [baseText.trim(), recognizedText].filter(Boolean).join(" ");
}
