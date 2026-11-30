const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const ALLOWED_VOICES = new Set([
  "id-ID-ArdiNeural",
  "id-ID-GadisNeural"
]);

exports.handler = async (event) => {
  // Handle CORS Preflight
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Gunakan metode POST" })
    };
  }

  try {
    const payload = JSON.parse(event.body || "{}");
    const text = String(payload.text || "").trim();
    const requestedVoice = String(payload.voice || "id-ID-GadisNeural").trim();
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : "id-ID-GadisNeural";

    if (!text) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Parameter 'text' tidak boleh kosong." })
      };
    }

    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

    // Sedikit percepat tempo (+5%) agar pas untuk ritme dialog drama pendek
    const streamResult = tts.toStream(text, { rate: "+5%" });
    const audioStream = streamResult.audioStream || streamResult;

    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on("data", (chunk) => chunks.push(chunk));
      audioStream.on("end", resolve);
      audioStream.on("error", reject);
    });

    const audioBuffer = Buffer.concat(chunks);

    return {
      statusCode: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store"
      },
      body: audioBuffer.toString("base64"),
      isBase64Encoded: true
    };
  } catch (err) {
    console.error("TTS Function Error:", err);
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: err.message || "Gagal memproses Edge-TTS" })
    };
  }
};
