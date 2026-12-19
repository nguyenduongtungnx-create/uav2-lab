export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export const GEMINI_MODELS = [
  { slug: "gemini-helium", name: "Gemini Helium (Mặc định)" },
  { slug: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" },
  { slug: "gemini-4-argon", name: "Gemini 4 Argon" },
  { slug: "gemini-4-neon", name: "Gemini 4 Neon" },
  { slug: "gemini-4-carbon", name: "Gemini 4 Carbon" },
  { slug: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
];

const CURATED_ORDER = new Map(GEMINI_MODELS.map((m, i) => [m.slug, i]));
const CURATED_NAMES = new Map(GEMINI_MODELS.map((m) => [m.slug, m.name]));

const EXCLUDED_MODEL_RE =
  /(embedding|imagen|veo|tts|audio|transcribe|live|aqa|robotics|computer-use|-image|lyria|decision|genie|nano-banana|learnlm|whisper)/i;
const VALID_SLUG_RE = /^[a-zA-Z0-9._-]+$/;

const KEY_STORAGE = "uav2.gemini.apiKey";
const MODEL_STORAGE = "uav2.gemini.model";
const EFFORT_STORAGE = "uav2.gemini.effort";
const MODELS_CACHE_STORAGE = "uav2.gemini.models";

export const THINKING_LEVEL_LABELS = {
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra High",
};

const ALL_LEVELS = ["minimal", "low", "medium", "high", "xhigh"];
const G4_XHIGH_LEVELS = ["low", "medium", "high", "xhigh"];
const STANDARD_LEVELS = ["low", "medium", "high"];
const FLASH_MINIMAL_LEVELS = ["minimal", "low", "medium", "high"];

export function getGeminiThinkingLevels(slug) {
  const s = (slug ?? "").toLowerCase();
  if (s === "gemini-helium" || s.startsWith("gemini-helium-")) return ALL_LEVELS;
  if (
    s.startsWith("gemini-4-neon") ||
    s.startsWith("gemini-4-hydrogen")
  ) {
    return G4_XHIGH_LEVELS;
  }
  if (
    s.startsWith("gemini-4-carbon") ||
    s.startsWith("gemini-4-argon") ||
    s.startsWith("gemini-3.8-flash")
  ) {
    return STANDARD_LEVELS;
  }
  if (
    s.startsWith("gemini-3.6-flash") ||
    s.startsWith("gemini-3.5-flash-lite") ||
    s.startsWith("gemini-3.1-flash-lite") ||
    s.startsWith("gemini-3-flash-preview")
  ) {
    return FLASH_MINIMAL_LEVELS;
  }
  return STANDARD_LEVELS;
}

export function getGeminiEffort(modelSlug) {
  try {
    const saved = (localStorage.getItem(EFFORT_STORAGE) ?? "").trim();
    if (!saved) return "";
    const allowed = getGeminiThinkingLevels(modelSlug);
    return allowed.includes(saved) ? saved : "";
  } catch {
    return "";
  }
}

export function saveGeminiEffort(effort, modelSlug) {
  const clean = (effort ?? "").trim();
  const allowed = modelSlug ? getGeminiThinkingLevels(modelSlug) : ALL_LEVELS;
  const next = clean && allowed.includes(clean) ? clean : "";
  try {
    if (next) localStorage.setItem(EFFORT_STORAGE, next);
    else localStorage.removeItem(EFFORT_STORAGE);
  } catch {}
  return next;
}

export function formatGeminiModeLabel(slug, effort, models = null) {
  const name = getGeminiModelName(slug, models).replace(/\s*\(Mặc định\)$/, "");
  const levelLabel = effort ? THINKING_LEVEL_LABELS[effort] ?? effort : "Mặc định";
  return `${name} · ${levelLabel}`;
}

export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0].slug;

export function getCachedGeminiModels() {
  try {
    const raw = JSON.parse(localStorage.getItem(MODELS_CACHE_STORAGE) ?? "null");
    if (Array.isArray(raw) && raw.length) {
      const cleaned = raw.filter(
        (m) =>
          m &&
          typeof m.slug === "string" &&
          VALID_SLUG_RE.test(m.slug) &&
          typeof m.name === "string"
      );
      if (cleaned.length) return cleaned;
    }
  } catch {}
  return GEMINI_MODELS;
}

export function saveCachedGeminiModels(models) {
  try {
    if (Array.isArray(models) && models.length) {
      localStorage.setItem(MODELS_CACHE_STORAGE, JSON.stringify(models));
    } else {
      localStorage.removeItem(MODELS_CACHE_STORAGE);
    }
  } catch {}
}

export function getGeminiModelName(slug, models = null) {
  const list = Array.isArray(models) && models.length ? models : getCachedGeminiModels();
  return list.find((m) => m.slug === slug)?.name ?? CURATED_NAMES.get(slug) ?? slug;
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
    localStorage.removeItem(MODELS_CACHE_STORAGE);
  } catch {}
}

export function getGeminiModel() {
  try {
    const saved = (localStorage.getItem(MODEL_STORAGE) ?? "").trim();
    return saved && VALID_SLUG_RE.test(saved) ? saved : DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveGeminiModel(slug) {
  const clean = (slug ?? "").trim();
  const next = clean && VALID_SLUG_RE.test(clean) ? clean : DEFAULT_GEMINI_MODEL;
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

export function normalizeGeminiModels(rawModels) {
  const map = new Map();
  for (const item of rawModels ?? []) {
    const rawName = typeof item?.name === "string" ? item.name : "";
    const slug = rawName.startsWith("models/") ? rawName.slice(7) : rawName;
    if (!slug || !slug.startsWith("gemini-") || !VALID_SLUG_RE.test(slug)) continue;
    if (EXCLUDED_MODEL_RE.test(slug)) continue;
    const methods = item?.supportedGenerationMethods;
    if (Array.isArray(methods) && methods.length && !methods.includes("generateContent")) {
      continue;
    }
    const label =
      CURATED_NAMES.get(slug) ??
      (typeof item?.displayName === "string" && item.displayName.trim()
        ? item.displayName.trim()
        : slug);
    map.set(slug, { slug, name: label });
  }
  const list = [...map.values()].sort((a, b) => {
    const ia = CURATED_ORDER.has(a.slug) ? CURATED_ORDER.get(a.slug) : 999;
    const ib = CURATED_ORDER.has(b.slug) ? CURATED_ORDER.get(b.slug) : 999;
    if (ia !== ib) return ia - ib;
    return b.slug.localeCompare(a.slug);
  });
  return list.length ? list : GEMINI_MODELS;
}

export async function fetchGeminiModels(apiKey, signal) {
  const clean = (apiKey ?? "").trim();
  if (!clean) throw new Error("missing_key");
  const all = [];
  let pageToken = "";
  for (let page = 0; page < 3; page++) {
    const qs = new URLSearchParams({ pageSize: "200" });
    if (pageToken) qs.set("pageToken", pageToken);
    const res = await fetch(`${GEMINI_API_BASE}/models?${qs.toString()}`, {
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
    const data = await res.json();
    if (Array.isArray(data?.models)) all.push(...data.models);
    pageToken = typeof data?.nextPageToken === "string" ? data.nextPageToken : "";
    if (!pageToken) break;
  }
  const models = normalizeGeminiModels(all);
  saveCachedGeminiModels(models);
  return models;
}

export async function verifyGeminiKey(apiKey, signal) {
  return fetchGeminiModels(apiKey, signal);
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
  thinkingLevel = "",
  systemInstruction,
  contextPrompt,
  history = [],
  signal,
  onDelta,
}) {
  const clean = (apiKey ?? "").trim();
  if (!clean) throw new Error("missing_key");

  const activeModel = model || DEFAULT_GEMINI_MODEL;
  const allowedLevels = getGeminiThinkingLevels(activeModel);
  const validLevel =
    thinkingLevel && allowedLevels.includes(thinkingLevel) ? thinkingLevel : "";
  const maxOutputTokens =
    validLevel === "xhigh"
      ? 8192
      : validLevel === "low" || validLevel === "minimal"
        ? 2048
        : 4096;

  const generationConfig = { max_output_tokens: maxOutputTokens };
  if (validLevel) generationConfig.thinking_level = validLevel;

  const body = {
    model: activeModel,
    system_instruction: systemInstruction,
    input: buildInputText(contextPrompt, history),
    store: false,
    stream: true,
    generation_config: generationConfig,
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
