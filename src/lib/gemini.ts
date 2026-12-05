const DEFAULT_PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

function getApiKeyInfo(): { key: string | null; envKeyName: string | null } {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { key: process.env.GEMINI_API_KEY.trim(), envKeyName: 'GEMINI_API_KEY' };
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return {
      key: process.env.GOOGLE_GENERATIVE_AI_API_KEY.trim(),
      envKeyName: 'GOOGLE_GENERATIVE_AI_API_KEY',
    };
  }
  return { key: null, envKeyName: null };
}

function getModelChain(): string[] {
  const preferred = process.env.GEMINI_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
  return Array.from(new Set([preferred, ...FALLBACK_MODELS]));
}

export function getGeminiStatus() {
  const { key, envKeyName } = getApiKeyInfo();
  const [primaryModel] = getModelChain();
  return {
    configured: Boolean(key),
    model: primaryModel,
    envKeyName,
  };
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function callGeminiRaw(params: {
  prompt: string;
  systemInstruction?: string;
  responseMimeType?: string;
  useGoogleSearch?: boolean;
}): Promise<{
  ok: boolean;
  text?: string;
  model?: string;
  error?: string;
  sources?: Array<{ title: string; url: string }>;
}> {
  const { key } = getApiKeyInfo();
  if (!key) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured.' };
  }

  const models = getModelChain();
  let lastError = 'Gemini request failed.';

  for (const model of models) {
    const attemptModes = params.useGoogleSearch ? [true, false] : [false];
    for (const withSearch of attemptModes) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const body: Record<string, any> = {
          contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
        };

        if (params.systemInstruction) {
          body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
        }

        if (params.responseMimeType) {
          body.generationConfig = { responseMimeType: params.responseMimeType };
        }

        if (withSearch) {
          body.tools = [{ google_search: {} }];
        }

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          }
        );

        clearTimeout(timer);

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          lastError = errJson?.error?.message || `HTTP ${res.status} on ${model}`;
          continue;
        }

        const data = await res.json();
        const candidate = data?.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const text = parts
          .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
          .join('')
          .trim();

        const chunks = candidate?.groundingMetadata?.groundingChunks || [];
        const sources: Array<{ title: string; url: string }> = chunks
          .map((c: any) => c?.web)
          .filter((w: any) => w?.uri)
          .map((w: any) => ({
            title: String(w.title || w.uri),
            url: String(w.uri),
          }))
          .slice(0, 6);

        if (text) {
          return { ok: true, text, model, sources };
        }
        lastError = `Empty response from ${model}`;
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err?.name === 'AbortError' ? `Timed out on ${model}` : err?.message || lastError;
      }
    }
  }

  return { ok: false, error: lastError };
}

export async function generateGeminiText(
  prompt: string,
  systemInstruction?: string,
  options?: { useGoogleSearch?: boolean }
): Promise<{
  ok: boolean;
  text?: string;
  model?: string;
  error?: string;
  sources?: Array<{ title: string; url: string }>;
}> {
  return callGeminiRaw({
    prompt,
    systemInstruction,
    useGoogleSearch: options?.useGoogleSearch,
  });
}

export async function generateGeminiJson<T>(
  prompt: string,
  systemInstruction?: string
): Promise<{ ok: boolean; data?: T; model?: string; error?: string }> {
  const res = await callGeminiRaw({
    prompt,
    systemInstruction,
    responseMimeType: 'application/json',
  });
  if (!res.ok || !res.text) {
    return { ok: false, error: res.error, model: res.model };
  }
  try {
    const parsed = JSON.parse(stripJsonFences(res.text)) as T;
    return { ok: true, data: parsed, model: res.model };
  } catch (err: any) {
    return {
      ok: false,
      model: res.model,
      error: `Invalid JSON from Gemini: ${err?.message || 'parse error'}`,
    };
  }
}

