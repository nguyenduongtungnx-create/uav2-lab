export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1";

export const GEMINI_MODELS = [
  { slug: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen (Mặc định)" },
  { slug: "gemini-4-argon", name: "Gemini 4 Argon (Suy luận nhanh)" },
  { slug: "gemini-4-neon", name: "Gemini 4 Neon (Cân bằng cao cấp)" },
  { slug: "gemini-4-carbon", name: "Gemini 4 Carbon (Suy luận sâu)" },
  { slug: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite (Siêu nhanh)" },
];

const KEY_STORAGE = "uav2.gemini.apiKey";
const MODEL_STORAGE = "uav2.gemini.model";

export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0].slug;

export function getGeminiModelName(slug) {
  return GEMINI_MODELS.find((m) => m.slug === slug)?.name ?? slug;
}

export function getGeminiKey() {
  try {
    return (localStorage.getItem(KEY_STORAGE) ?? "").trim();
  } catch {
    return "";
  }
}

export function saveGeminiKey(apiKey) {
  const clean = apiKey.trim();
  try {
    if (clean) localStorage.setItem(KEY_STORAGE, clean);
    else localStorage.removeItem(KEY_STORAGE);
  } catch {}
  return clean;
}

export function clearGeminiKey() {
  try {
    localStorage.removeItem(KEY_STORAGE);
  } catch {}
}

export function getGeminiModel() {
  try {
    const saved = (localStorage.getItem(MODEL_STORAGE) ?? "").trim();
    return GEMINI_MODELS.some((m) => m.slug === saved)
      ? saved
      : DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveGeminiModel(slug) {
  const next = GEMINI_MODELS.some((m) => m.slug === slug)
    ? slug
    : DEFAULT_GEMINI_MODEL;
  try {
    localStorage.setItem(MODEL_STORAGE, next);
  } catch {}
  return next;
}

export function maskGeminiKey(apiKey) {
  const clean = (apiKey ?? "").trim();
  if (!clean) return "";
  if (clean.length <= 8) return "••••" + clean.slice(-2);
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function mapHttpError(status, detail) {
  const msg = (detail ?? "").toLowerCase();
  if (status === 400 && (msg.includes("api key") || msg.includes("api_key"))) {
    return "API key không hợp lệ. Hãy kiểm tra lại key từ Google AI Studio.";
  }
  if (status === 401 || status === 403) {
    return "API key bị từ chối hoặc chưa có quyền gọi Gemini API.";
  }
  if (status === 404) {
    return "Model Gemini này chưa khả dụng cho API key hiện tại. Hãy chọn model khác.";
  }
  if (status === 429) {
    return "Đã vượt hạn mức hoặc giới hạn tốc độ Gemini API. Hãy thử lại sau ít phút.";
  }
  if (status >= 500) {
    return "Máy chủ Gemini đang bận. Vui lòng thử lại sau.";
  }
  return detail
    ? `Lỗi Gemini API (${status}): ${detail}`
    : `Lỗi Gemini API (${status}).`;
}

export function geminiErrorText(err) {
  if (!err) return "Chưa kết nối được Gemini API. Hãy kiểm tra mạng và API key.";
  const code = err instanceof Error ? err.message : String(err);
  if (code === "missing_key") return "Chưa nhập Gemini API key.";
  if (code === "timeout") return "Đã hết thời gian chờ Gemini trả lời. Vui lòng thử lại.";
  if (code === "empty_reply") return "Gemini không trả về nội dung văn bản. Hãy thử câu hỏi khác.";
  if (err instanceof TypeError) {
    return "Không kết nối được tới Google Gemini API. Hãy kiểm tra Internet hoặc tiện ích chặn quảng cáo.";
  }
  return code || "Chưa kết nối được Gemini API.";
}

async function readErrorMessage(response) {
  try {
    const data = await response.json();
    return data?.error?.message ?? "";
  } catch {
    return "";
  }
}

export async function verifyGeminiKey(apiKey, signal) {
  const clean = (apiKey ?? "").trim();
  if (!clean) throw new Error("missing_key");
  const res = await fetch(`${GEMINI_API_BASE}/models?pageSize=5`, {
    method: "GET",
    headers: { "x-goog-api-key": clean },
    credentials: "omit",
    cache: "no-store",
    signal,
  });
  if (!res.ok) {
    const detail = await readErrorMessage(res);
    throw new Error(mapHttpError(res.status, detail));
  }
  return true;
}

function buildInputText(contextPrompt, history) {
  const lines = [];
  if (history?.length) {
    lines.push("Lịch sử hội thoại gần đây:");
    for (const turn of history) {
      const label = turn.role === "assistant" ? "Trợ lý" : "Người dùng";
      lines.push(`${label}: ${turn.content}`);
    }
    lines.push("");
  }
  lines.push(contextPrompt);
  return lines.join("\n");
}

function extractStepsText(payload) {
  const steps = Array.isArray(payload?.steps) ? payload.steps : [];
  let out = "";
  for (const step of steps) {
    if (step?.type !== "model_output") continue;
    const content = Array.isArray(step.content) ? step.content : [];
    for (const part of content) {
      if (part?.type === "text" && typeof part.text === "string") {
        out += part.text;
      }
    }
  }
  if (!out && typeof payload?.output_text === "string") {
    out = payload.output_text;
  }
  return out;
}

export async function streamGeminiAnswer({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  systemInstruction,
  contextPrompt,
  history = [],
  signal,
  onDelta,
}) {
  const clean = (apiKey ?? "").trim();
  if (!clean) throw new Error("missing_key");

  const body = {
    model: model || DEFAULT_GEMINI_MODEL,
    system_instruction: systemInstruction,
    input: buildInputText(contextPrompt, history),
    store: false,
    stream: true,
    generation_config: {
      max_output_tokens: 1200,
    },
  };

  const res = await fetch(`${GEMINI_API_BASE}/interactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": clean,
    },
    body: JSON.stringify(body),
    credentials: "omit",
    cache: "no-store",
    signal,
  });

  if (!res.ok) {
    const detail = await readErrorMessage(res);
    throw new Error(mapHttpError(res.status, detail));
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!res.body || contentType.includes("application/json")) {
    const data = await res.json();
    const text = extractStepsText(data);
    if (!text.trim()) throw new Error("empty_reply");
    onDelta?.(text);
    return text;
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let fullText = "";

  const processEventBlock = (block) => {
    const dataLines = [];
    for (const rawLine of block.split(/\r?\n/)) {
      if (rawLine.startsWith("data:")) {
        dataLines.push(rawLine.slice(5).trimStart());
      }
    }
    if (!dataLines.length) return;
    const raw = dataLines.join("\n").trim();
    if (!raw || raw === "[DONE]") return;
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    if (payload.event_type === "error" || payload.error) {
      const msg = payload.error?.message ?? "Lỗi khi nhận phản hồi từ Gemini.";
      throw new Error(msg);
    }
    if (
      payload.event_type === "step.delta" &&
      payload.delta?.type === "text" &&
      typeof payload.delta.text === "string"
    ) {
      fullText += payload.delta.text;
      onDelta?.(fullText);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      if (part.trim()) processEventBlock(part);
    }
  }
  if (buffer.trim()) processEventBlock(buffer);

  if (!fullText.trim()) throw new Error("empty_reply");
  return fullText;
}
