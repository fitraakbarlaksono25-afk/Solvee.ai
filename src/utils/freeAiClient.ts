export type FreeAiProviderId =
  | 'auto'
  | 'ovh_free'
  | 'pollinations_free'
  | 'llm7_free';

export interface FreeAiProviderMeta {
  id: FreeAiProviderId;
  label: string;
  shortLabel: string;
  endpointLabel: string;
  models: string[];
  keyless: boolean;
  description: string;
}

export const FREE_AI_PROVIDERS_CATALOG: FreeAiProviderMeta[] = [
  {
    id: 'auto',
    label: 'Otomatis (Rotasi API AI Publik Gratis)',
    shortLabel: 'Free AI Auto',
    endpointLabel: 'OVHcloud -> Pollinations -> LLM7',
    models: ['gpt-oss-120b', 'Meta-Llama-3_3-70B-Instruct', 'gpt-oss-20b'],
    keyless: true,
    description:
      'Mencoba gateway AI publik gratis secara otomatis dari browser Anda sendiri agar kuota antar pengguna tidak saling berebut.',
  },
  {
    id: 'ovh_free',
    label: 'OVHcloud AI Free (Keyless)',
    shortLabel: 'OVHcloud Free',
    endpointLabel: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1',
    models: ['gpt-oss-120b', 'Meta-Llama-3_3-70B-Instruct', 'gpt-oss-20b'],
    keyless: true,
    description: 'Model open-weight besar gratis tanpa API key (2 RPM per IP).',
  },
  {
    id: 'pollinations_free',
    label: 'Pollinations AI Free (GitHub)',
    shortLabel: 'Pollinations Free',
    endpointLabel: 'https://text.pollinations.ai/openai',
    models: ['gpt-oss-20b'],
    keyless: true,
    description: 'Gateway open-source GitHub pollinations/pollinations tanpa API key.',
  },
  {
    id: 'llm7_free',
    label: 'LLM7 Public Free (Keyless)',
    shortLabel: 'LLM7 Free',
    endpointLabel: 'https://api.llm7.io/v1',
    models: ['gpt-oss:20b', 'mistral-Nemo-Instruct-2407', 'default'],
    keyless: true,
    description: 'Endpoint OpenAI-compatible publik gratis (token placeholder "unused").',
  },
];

export interface FreeChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface FreeAiCompletionResult {
  text: string;
  providerId: Exclude<FreeAiProviderId, 'auto'>;
  providerLabel: string;
  modelUsed: string;
}

// Per-tab cooldown map so rate-limited free endpoints are skipped instantly
const providerCooldowns = new Map<string, number>();

function isOnCooldown(key: string): boolean {
  const until = providerCooldowns.get(key) || 0;
  return Date.now() < until;
}

function setCooldown(key: string, durationMs: number): void {
  providerCooldowns.set(key, Date.now() + durationMs);
}

interface ProviderAttemptConfig {
  id: Exclude<FreeAiProviderId, 'auto'>;
  label: string;
  url: string;
  model: string;
  headers: Record<string, string>;
  timeoutMs: number;
  supportsJsonObject: boolean;
  omitTemperature?: boolean;
}

function buildBrowserAttempts(preferred: FreeAiProviderId): ProviderAttemptConfig[] {
  const all: ProviderAttemptConfig[] = [
    {
      id: 'pollinations_free',
      label: 'Pollinations Fast',
      url: 'https://text.pollinations.ai/openai',
      model: 'openai',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 20000,
      supportsJsonObject: false,
      omitTemperature: true,
    },
    {
      id: 'ovh_free',
      label: 'OVHcloud Qwen 3.5',
      url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
      model: 'Qwen3.5-9B',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 16000,
      supportsJsonObject: false,
    },
    {
      id: 'ovh_free',
      label: 'OVHcloud Gemma 4',
      url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
      model: 'gemma-4-26b-a4b',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 16000,
      supportsJsonObject: false,
    },
    {
      id: 'ovh_free',
      label: 'OVHcloud Llama 3.3',
      url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
      model: 'Meta-Llama-3_3-70B-Instruct',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 14000,
      supportsJsonObject: false,
    },
    {
      id: 'ovh_free',
      label: 'OVHcloud GPT-OSS 120B',
      url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
      model: 'gpt-oss-120b',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 14000,
      supportsJsonObject: false,
    },
    {
      id: 'llm7_free',
      label: 'LLM7 Free',
      url: 'https://api.llm7.io/v1/chat/completions',
      model: 'gpt-oss:20b',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer unused',
      },
      timeoutMs: 10000,
      supportsJsonObject: true,
    },
  ];

  if (preferred === 'auto') {
    return all;
  }
  const preferredList = all.filter((item) => item.id === preferred);
  const fallbackList = all.filter((item) => item.id !== preferred);
  return [...preferredList, ...fallbackList];
}

function extractOpenAiContent(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const obj = data as {
    choices?: Array<{
      message?: { content?: unknown };
      text?: unknown;
    }>;
    output_text?: unknown;
    response?: unknown;
    error?: unknown;
    message?: unknown;
  };
  if (obj.error) return '';
  if (typeof obj.message === 'string' && /rate\s*exceeded|quota|too\s*many\s*requests/i.test(obj.message)) return '';
  const choiceContent = obj.choices?.[0]?.message?.content;
  if (typeof choiceContent === 'string') return choiceContent;
  if (typeof obj.choices?.[0]?.text === 'string') return obj.choices[0].text;
  if (typeof obj.output_text === 'string') return obj.output_text;
  if (typeof obj.response === 'string') return obj.response;
  return '';
}

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  return fetch(url, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  });
}

export function extractJsonFromAiText<T = Record<string, any>>(rawText: string): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Respons JSON dari API gratis kosong.');
  }

  // 1. Direct parse
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // continue
  }

  // 2. Strip ```json ... ``` fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim()) as T;
    } catch {
      // continue
    }
  }

  // 3. Slice outermost { ... }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
  }

  throw new Error('Format respons dari AI publik tidak berupa JSON valid.');
}

export async function callFreeAiChatBrowser(params: {
  messages: FreeChatMessage[];
  preferredProvider?: FreeAiProviderId;
  jsonMode?: boolean;
  onDelta?: (deltaText: string, providerLabel: string, modelUsed: string) => void;
  signal?: AbortSignal;
}): Promise<FreeAiCompletionResult> {
  const preferred = params.preferredProvider || 'auto';
  const attempts = buildBrowserAttempts(preferred);
  const errors: string[] = [];

  for (const attempt of attempts) {
    if (params.signal?.aborted) {
      throw new Error('Permintaan dibatalkan pengguna.');
    }
    const cooldownKey = attempt.id;
    if (isOnCooldown(cooldownKey)) {
      errors.push(`${attempt.label} (${attempt.model}): sedang jeda rate limit`);
      continue;
    }

    try {
      const wantStream = Boolean(params.onDelta && !params.jsonMode && attempt.id !== 'pollinations_free');
      const bodyPayload: Record<string, unknown> = {
        model: attempt.model,
        messages: params.messages,
        stream: wantStream,
      };
      if (!attempt.omitTemperature) {
        bodyPayload.temperature = params.jsonMode ? 0.2 : 0.65;
      }
      if (params.jsonMode && attempt.supportsJsonObject) {
        bodyPayload.response_format = { type: 'json_object' };
      }

      const resp = await fetchWithTimeout(
        attempt.url,
        {
          method: 'POST',
          headers: attempt.headers,
          body: JSON.stringify(bodyPayload),
        },
        attempt.timeoutMs,
        params.signal,
      );

      if (resp.status === 429 || resp.status === 402 || resp.status === 503) {
        const retrySec = Number(resp.headers.get('retry-after') || '0');
        const cooldownMs = Number.isFinite(retrySec) && retrySec > 0
          ? Math.min(Math.max(retrySec * 1000, 10_000), 120_000)
          : 45_000;
        setCooldown(cooldownKey, cooldownMs);
        errors.push(`${attempt.label} (${attempt.model}): HTTP ${resp.status}`);
        continue;
      }

      if (!resp.ok) {
        setCooldown(cooldownKey, 20_000);
        errors.push(`${attempt.label} (${attempt.model}): HTTP ${resp.status}`);
        continue;
      }

      const contentType = resp.headers.get('content-type') || '';

      // Handle SSE streaming response cleanly when available
      if (wantStream && contentType.includes('text/event-stream') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done || params.signal?.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payloadStr = trimmed.slice(5).trim();
            if (!payloadStr || payloadStr === '[DONE]') continue;
            try {
              const evt = JSON.parse(payloadStr) as {
                choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
              };
              const delta = evt.choices?.[0]?.delta?.content || evt.choices?.[0]?.message?.content || '';
              if (delta) {
                fullText += delta;
                params.onDelta?.(delta, attempt.label, attempt.model);
              }
            } catch {
              // ignore partial SSE JSON
            }
          }
        }

        if (fullText.trim()) {
          return {
            text: fullText.trim(),
            providerId: attempt.id,
            providerLabel: attempt.label,
            modelUsed: attempt.model,
          };
        }
        errors.push(`${attempt.label}: stream kosong`);
        continue;
      }

      // Standard JSON completion response
      const rawText = await resp.text();
      let contentText = '';
      try {
        const json = JSON.parse(rawText);
        contentText = extractOpenAiContent(json).trim();
      } catch {
        contentText = rawText.trim();
      }

      if (!contentText || /rate\s*exceeded|too\s*many\s*requests|quota\s*exceeded|rate\s*limit/i.test(contentText)) {
        setCooldown(cooldownKey, 30_000);
        errors.push(`${attempt.label}: rate limit reached`);
        continue;
      }

      // Simulate gentle progressive streaming only if caller expected onDelta
      if (params.onDelta && !params.jsonMode) {
        params.onDelta(contentText, attempt.label, attempt.model);
      }

      return {
        text: contentText,
        providerId: attempt.id,
        providerLabel: attempt.label,
        modelUsed: attempt.model,
      };
    } catch (err) {
      if (params.signal?.aborted) {
        throw new Error('Permintaan dibatalkan pengguna.');
      }
      setCooldown(cooldownKey, 20_000);
      errors.push(`${attempt.label}: ${err instanceof Error ? err.message : 'network error'}`);
    }
  }

  throw new Error(
    `Semua gateway API AI publik gratis dari browser sedang sibuk (${errors.slice(0, 3).join(' | ')}).`,
  );
}
