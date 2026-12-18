/* ---------------------------------------------------------------------------
 * Bring-your-own-AI adapter — pure module, no imports.
 *
 * Whoever hosts Causeway plugs in the model they already use. Nothing here is
 * tied to a vendor. Configuration is read through an injected `env` reader so
 * the adapter can be exercised with synthetic data (scripts/test-llm-adapter.mjs).
 *
 *   LLM_PROVIDER   openai | anthropic | gemini | azure | ollama      (default: openai)
 *   LLM_MODEL      model id — required, no default
 *   LLM_API_KEY    provider API key (not needed for ollama)
 *   LLM_API_URL    optional — override the provider endpoint. With `openai` this
 *                  turns the adapter into any OpenAI-compatible service: OpenRouter,
 *                  Groq, Together, Mistral, vLLM, LM Studio, LiteLLM, Ollama /v1 …
 *   AZURE_OPENAI_API_VERSION   optional (azure only), default 2024-10-21
 *   LLM_MAX_TOKENS            optional, default 2048
 *
 * Error hygiene: upstream response bodies are never read, logged or returned —
 * they can echo request content (Attachment text, names) and are provider-specific.
 * Callers get a typed error carrying only { provider, status }.
 *
 * Guide: docs/CONFIGURATION.md#bring-your-own-ai
 * ------------------------------------------------------------------------- */

export type LlmProvider = 'openai' | 'anthropic' | 'gemini' | 'azure' | 'ollama';

export interface LlmConfig {
  provider: LlmProvider;
  url: string;
  key?: string;
  model: string;
  maxTokens: number;
  /** azure only */
  azureApiVersion?: string;
}

/** Something the operator must configure. Message is safe to show to end users. */
export class LlmNotConfigured extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmNotConfigured';
  }
}

/** Provider answered with a non-2xx. Carries only non-sensitive metadata. */
export class LlmUpstreamError extends Error {
  readonly provider: LlmProvider;
  readonly status: number;
  constructor(provider: LlmProvider, status: number) {
    super(`AI provider "${provider}" returned HTTP ${status}`);
    this.name = 'LlmUpstreamError';
    this.provider = provider;
    this.status = status;
  }
}

export interface EnvReader {
  get(name: string): string | undefined;
}

export const DEFAULT_ENDPOINTS: Record<LlmProvider, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models',
  azure: '', // https://<resource>.openai.azure.com — must be supplied via LLM_API_URL
  ollama: 'http://127.0.0.1:11434/v1/chat/completions',
};

export const DEFAULT_MAX_TOKENS = 2048;
export const DEFAULT_AZURE_API_VERSION = '2024-10-21';

export const DEFAULT_SYSTEM_PROMPT = `أنت مستشار تطوير مهني خبير. مهمتك إنشاء خطة تطوير مهني شاملة ومخصصة للمشارك بناءً على بياناته.

يجب أن تتضمن الخطة:
1. تحليل الوضع الحالي: ملخص لنقاط القوة والمهارات
2. الفجوات المهارية: المهارات التي يحتاج لتطويرها
3. أهداف التطوير: قصيرة/متوسطة/طويلة المدى
4. خطة التعلم: دورات وشهادات مقترحة
5. مهام عملية لتطوير المهارات
6. مؤشرات النجاح

اكتب الخطة بأسلوب احترافي ومحفز، وباللغة نفسها التي كُتبت بها بيانات العضو.`;

export function loadLlmConfig(env: EnvReader): LlmConfig {
  const raw = (env.get('LLM_PROVIDER') ?? 'openai').trim().toLowerCase();
  if (!(raw in DEFAULT_ENDPOINTS)) {
    throw new LlmNotConfigured(
      `Unknown LLM_PROVIDER "${raw}". Use one of: ${Object.keys(DEFAULT_ENDPOINTS).join(', ')}.`,
    );
  }
  const provider = raw as LlmProvider;
  const model = env.get('LLM_MODEL')?.trim();
  const key = env.get('LLM_API_KEY')?.trim() || undefined;
  const override = env.get('LLM_API_URL')?.trim();
  const maxTokens = Number(env.get('LLM_MAX_TOKENS') ?? DEFAULT_MAX_TOKENS) || DEFAULT_MAX_TOKENS;

  const missing: string[] = [];
  if (!model) missing.push('LLM_MODEL');
  if (provider === 'azure' && !override) missing.push('LLM_API_URL (your Azure OpenAI resource endpoint)');
  if (provider !== 'ollama' && !key) missing.push('LLM_API_KEY');
  if (missing.length) {
    throw new LlmNotConfigured(
      `AI development plans are not configured on this deployment. The operator must set: ${missing.join(', ')}. ` +
        'See docs/CONFIGURATION.md → Bring your own AI.',
    );
  }

  return {
    provider,
    url: override || DEFAULT_ENDPOINTS[provider],
    key,
    model: model!,
    maxTokens,
    azureApiVersion: env.get('AZURE_OPENAI_API_VERSION')?.trim() || undefined,
  };
}

/** Single turn: system + user → assistant text. Each provider speaks its own dialect. */
export async function chat(
  cfg: LlmConfig,
  system: string,
  user: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  switch (cfg.provider) {
    case 'anthropic': {
      const res = await fetchImpl(cfg.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': cfg.key!,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: cfg.model,
          max_tokens: cfg.maxTokens,
          system,
          messages: [{ role: 'user', content: user }],
        }),
      });
      if (!res.ok) throw new LlmUpstreamError(cfg.provider, res.status);
      const data = await res.json();
      type Block = { type: string; text?: string };
      return (data.content as Block[] | undefined)?.map((b) => b.text ?? '').join('') ?? '';
    }

    case 'gemini': {
      const res = await fetchImpl(`${cfg.url}/${encodeURIComponent(cfg.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.key! },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: cfg.maxTokens },
        }),
      });
      if (!res.ok) throw new LlmUpstreamError(cfg.provider, res.status);
      const data = await res.json();
      type Part = { text?: string };
      return (data.candidates?.[0]?.content?.parts as Part[] | undefined)?.map((p) => p.text ?? '').join('') ?? '';
    }

    case 'azure': {
      const apiVersion = cfg.azureApiVersion ?? DEFAULT_AZURE_API_VERSION;
      const url = `${cfg.url.replace(/\/+$/, '')}/openai/deployments/${encodeURIComponent(cfg.model)}/chat/completions?api-version=${apiVersion}`;
      // Azure addresses the deployment in the URL; its contract omits `model` from the body.
      return openAiCompatible(url, cfg.key!, cfg.model, cfg.maxTokens, system, user, fetchImpl, 'azure', false, 'api-key');
    }

    case 'ollama':
    case 'openai':
    default: {
      // OpenAI dialect — also OpenRouter, Groq, Together, Mistral, vLLM, LM Studio, LiteLLM, Ollama /v1 …
      return openAiCompatible(cfg.url, cfg.key, cfg.model, cfg.maxTokens, system, user, fetchImpl, cfg.provider, true, 'bearer');
    }
  }
}

async function openAiCompatible(
  url: string,
  key: string | undefined,
  model: string,
  maxTokens: number,
  system: string,
  user: string,
  fetchImpl: typeof fetch,
  provider: LlmProvider,
  includeModelInBody: boolean,
  authMode: 'bearer' | 'api-key',
): Promise<string> {
  const auth = !key ? {} : authMode === 'api-key' ? { 'api-key': key } : { authorization: `Bearer ${key}` };
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...auth,
    },
    body: JSON.stringify({
      ...(includeModelInBody ? { model } : {}),
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new LlmUpstreamError(provider, res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}
