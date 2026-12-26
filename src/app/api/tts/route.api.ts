import { NextResponse, type NextRequest } from "next/server";

const MAX_TEXT_CHARS = 2200;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

const ALLOWED_VOICES = new Set(["Aoede", "Puck", "Charon", "Kore"]);

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return true;
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " Code example omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_~>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

function detectLanguageHint(text: string, preferred: string): string {
  if (preferred === "bn") return "Bengali (বাংলা) with authentic Bengali phonetics and rhythm";
  if (preferred === "hi") return "Hindi (हिन्दी) with natural Hindi articulation";
  if (preferred === "en") return "clear, natural conversational English";
  if (/[\u0980-\u09FF]/.test(text)) {
    return "Bengali (বাংলা) — pronounce Bengali words naturally and switch smoothly to English for any English technical terms";
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return "Hindi (हिन्दी) — pronounce Hindi words naturally and switch smoothly to English for any English technical terms";
  }
  return "natural conversational speech matching the exact language in the text (English, Banglish, or Hinglish — do NOT translate)";
}

/**
 * Wraps raw 16-bit mono PCM bytes into a standard RIFF WAVE buffer
 * so every browser and Android WebView plays it natively via <audio>.
 */
function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesizeWithModel(
  model: string,
  text: string,
  voiceName: string,
  langHint: string,
  apiKey: string,
): Promise<Buffer> {
  const prompt = [
    `Read the following text aloud naturally as Sujo, a warm, clear, intelligent study companion.`,
    `Language & pronunciation guide: ${langHint}.`,
    `Style: human-like conversational pacing, crisp consonants, gentle natural pauses at punctuation, natural rising intonation for questions. Do NOT translate, summarize, add extra words, or say any intro.`,
    "",
    text,
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      },
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw Object.assign(new Error("QUOTA_BUSY"), { status: 429 });
  if (!res.ok) throw Object.assign(new Error("TTS_FAILED"), { status: res.status });
  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
    }>;
  };
  const inline = payload.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) throw new Error("EMPTY_AUDIO");

  const pcm = Buffer.from(inline.data, "base64");
  const rateMatch = (inline.mimeType || "").match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  return wrapPcmAsWav(pcm, sampleRate, 1, 16);
}

export async function POST(request: NextRequest) {
  if (process.env.AI_DISABLED === "true") {
    return NextResponse.json(
      { error: "Neural voice synthesis is temporarily disabled." },
      { status: 503 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Gemini API is not configured on this server." },
      { status: 503 },
    );
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Voice preview/playback limit reached briefly. Please try again shortly." },
      { status: 429 },
    );
  }

  let body: { text?: string; voiceName?: string; language?: string };
  try {
    body = (await request.json()) as { text?: string; voiceName?: string; language?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const cleaned = cleanTextForSpeech(String(body.text || ""));
  if (!cleaned) {
    return NextResponse.json({ error: "No speakable text provided." }, { status: 400 });
  }

  const voiceName = ALLOWED_VOICES.has(String(body.voiceName || ""))
    ? String(body.voiceName)
    : "Aoede";
  const langHint = detectLanguageHint(cleaned, String(body.language || "auto"));

  const models = [
    process.env.GEMINI_TTS_MODEL || "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
  ];

  let lastStatus = 502;
  for (const model of models) {
    try {
      const wav = await synthesizeWithModel(model, cleaned, voiceName, langHint, apiKey);
      return new NextResponse(new Uint8Array(wav), {
        status: 200,
        headers: {
          "content-type": "audio/wav",
          "cache-control": "no-store",
          "x-tts-model": model,
          "x-tts-voice": voiceName,
        },
      });
    } catch (err) {
      lastStatus = (err as { status?: number }).status || 502;
      console.error(`Gemini TTS failed for ${model}:`, lastStatus);
      if (lastStatus === 429) break;
    }
  }

  return NextResponse.json(
    {
      error:
        lastStatus === 429
          ? "Neural voice quota is temporarily busy. Falling back to device voice."
          : "Could not generate neural voice right now. Falling back to device voice.",
    },
    { status: lastStatus === 429 ? 429 : 502 },
  );
}
