// src/services/ai.ts
// Replacement AI service with robust text extraction and dev-proxy support.
// Overwrites previous file — paste this entire file into src/services/ai.ts

import { AIResponse, AIServiceConfig } from '../state/types';

const GENAI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_DEV_PROXY = 'http://localhost:8787';

/***********************
 * MOCK (DEV) SERVICE
 ***********************/
export async function mockContinueWriting(context: string): Promise<AIResponse> {
  await new Promise((r) => setTimeout(r, 700 + Math.random() * 900));
  if (Math.random() < 0.03) throw new Error('Simulated network error (mock)');
  const continuations = [
    ' This is a mock continuation that follows your text.',
    ' The mock AI suggests building on the previous idea with a focused paragraph.',
    ' Consider exploring secondary implications and minute details to enrich the narrative.',
  ];
  return { text: continuations[Math.floor(Math.random() * continuations.length)], model: 'mock-ai-v1', tokensUsed: 10 };
}

/***********************
 * HELPERS
 ***********************/
function normalizeModelPath(rawModel: string | undefined | null): string {
  const model = String(rawModel ?? '').trim();
  if (!model || model.length === 0 || model.includes('<') || model.toLowerCase().includes('leave empty')) {
    throw new Error(
      'Invalid or missing model name. Set VITE_GEMINI_MODEL to a valid model id (e.g. "models/gemini-2.5-pro" or "gemini-2.5-pro"), or leave VITE_GEMINI_API_KEY undefined to use the mock in development.'
    );
  }
  if (model.startsWith('models/')) return model;
  return `models/${model}`;
}

async function fetchJsonSafe(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Very robust recursive search for generated text in arbitrary nested response shapes.
 * It returns the first string that looks like model output in commonly used keys.
 * UPDATED: Includes fix to ignore model IDs and metadata.
 */
function findGeneratedText(obj: any): string | null {
  if (!obj || typeof obj !== 'object') return null;

  // Quick checks for common direct shapes
  if (typeof obj === 'string' && obj.trim().length > 0) return obj;

  // Common candidate paths
  const candidatePaths = [
    ['candidates', 0, 'content', 'parts', 0, 'text'],
    ['candidates', 0, 'text'],
    ['candidates', 0, 'outputText'],
    ['outputs', 0, 'content', 'parts', 0, 'text'],
    ['outputs', 0, 'text'],
    ['data', 'candidates', 0, 'content', 'parts', 0, 'text'],
    ['data', 'outputs', 0, 'content', 'parts', 0, 'text'],
    ['data', 'candidates', 0, 'text'],
    ['data', 'outputs', 0, 'text'],
  ];

  for (const path of candidatePaths) {
    let cur = obj;
    let ok = true;
    for (const key of path) {
      if (cur == null) {
        ok = false;
        break;
      }
      cur = cur[key as any];
    }
    if (ok && typeof cur === 'string' && cur.trim().length > 0) return cur;
  }

  // If not found, perform a DFS search limited to reasonable depth and nodes
  const seen = new WeakSet();
  const stack: any[] = [obj];
  const maxNodes = 2000;
  let nodesVisited = 0;

  // Keys to explicitly IGNORE (so we don't return metadata or model names)
  const IGNORED_KEYS = new Set(['model', 'modelVersion', 'name', 'role', 'finishReason', 'blockReason']);

  while (stack.length && nodesVisited < maxNodes) {
    const node = stack.pop();
    nodesVisited++;
    if (!node || typeof node !== 'object') continue;
    if (seen.has(node)) continue;
    seen.add(node);

    // Check for text-like properties on this node
    for (const key of Object.keys(node)) {
      // 1. Skip metadata keys
      if (IGNORED_KEYS.has(key)) continue;

      try {
        const val = node[key];
        
        // 2. Check if it's a string
        if (typeof val === 'string' && val.trim().length > 0) {
            
          // 3. Skip strings that look like model IDs or system paths
          if (val.startsWith('models/') || val.includes('gemini-') || val.includes('gpt-')) continue;

          // 4. Heuristics: must be reasonably long or look like a sentence
          if (val.length > 8 || /[.!?]/.test(val)) return val;
          
        } else if (Array.isArray(val)) {
          // check small arrays for strings
          for (const el of val) {
            if (typeof el === 'string' && el.trim().length > 0) {
                 if (el.startsWith('models/') || el.includes('gemini-')) continue;
                 if (el.length > 8 || /[.!?]/.test(el)) return el;
            }
            if (typeof el === 'object' && el !== null) stack.push(el);
          }
        } else if (typeof val === 'object' && val !== null) {
          stack.push(val);
        }
      } catch {
        // ignore weird getters
      }
    }
  }

  return null;
}

/***********************
 * PROXY (DEV) HELPERS
 ***********************/
async function callLocalProxyForGenerate(proxyBase: string, modelPath: string, prompt: string, generationConfig?: any) {
  const base = (proxyBase || DEFAULT_DEV_PROXY).replace(/\/$/, '');
  
  // <--- API CALL HAPPENS HERE (PROXY MODE)
  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelPath, prompt, generationConfig: generationConfig ?? {} }),
  });

  if (!res.ok) {
    const body = await fetchJsonSafe(res);
    throw new Error(body?.error || `Proxy generate failed: ${res.status}`);
  }

  const json = await res.json();
  
  // [DEBUG] Log the full response
  console.log('%c >>> [PROXY] RAW GEMINI RESPONSE:', 'color: #0f0; font-weight: bold;', JSON.stringify(json, null, 2));

  return json;
}

export async function listGeminiModels(apiKeyOrProxyBase: string, useProxy = false): Promise<any> {
  if (!apiKeyOrProxyBase) throw new Error('API key or proxy base required for listGeminiModels');
  if (useProxy) {
    const pb = apiKeyOrProxyBase.replace(/\/$/, '');
    const res = await fetch(`${pb}/api/list-models`);
    if (!res.ok) {
      const err = await fetchJsonSafe(res);
      throw new Error(err?.error || `Proxy list-models failed: ${res.status}`);
    }
    return res.json();
  }
  const res = await fetch(`${GENAI_BASE}/models?key=${encodeURIComponent(apiKeyOrProxyBase)}`);
  if (!res.ok) {
    const err = await fetchJsonSafe(res);
    throw new Error(err?.error?.message || `ListModels failed with status ${res.status}`);
  }
  return res.json();
}

/***********************
 * MAIN GEMINI CALL
 ***********************/
export async function continueWritingWithGemini(context: string, config?: AIServiceConfig): Promise<AIResponse> {
  const apiKey = config?.apiKey || (import.meta.env.VITE_GEMINI_API_KEY as string | undefined);
  const rawModel = config?.model || (import.meta.env.VITE_GEMINI_MODEL as string | undefined);
  const dev = import.meta.env.DEV === true || import.meta.env.DEV === 'true';
  const proxyBase = (import.meta.env.VITE_PROXY_BASE as string | undefined) ?? DEFAULT_DEV_PROXY;

  if (!apiKey && !dev) {
    throw new Error('Gemini API key not configured (VITE_GEMINI_API_KEY)');
  }

  const modelPath = normalizeModelPath(rawModel || '');
  const prompt = `You are given the following text. Continue writing from where it ends. 
Do NOT repeat the text that was provided — write only the continuation (1-3 sentences). 
Keep tone and style consistent.

=== START CONTEXT ===
${context}
=== END CONTEXT ===

Continue here:`;

  if (dev) {
    // call local proxy
    const raw = await callLocalProxyForGenerate(proxyBase, modelPath, prompt, {
      temperature: config?.temperature ?? 0.7,
      maxOutputTokens: config?.maxTokens ?? 4000,
      topP: config?.topP ?? 0.8,
      topK: config?.topK ?? 40,
    });

    // Attempt extraction
    const extracted = findGeneratedText(raw);
    console.debug('[AI] extracted text (proxy):', extracted);
    if (!extracted) {
      // include helpful preview in the thrown error
      const preview = (() => {
        try {
          const p = JSON.stringify(raw, null, 2);
          return p.length > 1000 ? p.slice(0, 1000) + '... (truncated)' : p;
        } catch {
          return String(raw);
        }
      })();
      throw new Error(`No text returned by proxy/Gemini. Response preview: ${preview}`);
    }

    const tokensUsed = raw?.data?.usageMetadata?.totalTokenCount ?? raw?.usageMetadata?.totalTokenCount ?? raw?.usage?.totalTokens ?? undefined;
    return { text: String(extracted).trim(), model: modelPath, tokensUsed };
  }

  // Production/direct call (server-side should use this)
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: config?.temperature ?? 0.7,
      maxOutputTokens: config?.maxTokens ?? 4000,
      topP: config?.topP ?? 0.8,
      topK: config?.topK ?? 40,
    },
  };

  const url = `${GENAI_BASE}/${modelPath}:generateContent?key=${encodeURIComponent(apiKey as string)}`;

  // <--- API CALL HAPPENS HERE (DIRECT MODE)
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 404) {
      try {
        const modelsList = await listGeminiModels(apiKey as string);
        const availableModels =
          Array.isArray(modelsList?.models) && modelsList.models.length
            ? modelsList.models.slice(0, 50).map((m: any) => `${m.name}`).join(', ')
            : JSON.stringify(modelsList);
        throw new Error(`Model "${modelPath}" not found. Available models (partial): ${availableModels}`);
      } catch (lmErr) {
        const errJson = await fetchJsonSafe(res);
        throw new Error(`Model "${modelPath}" not found (404). Server message: ${errJson?.error?.message || res.status}. ListModels failed: ${lmErr instanceof Error ? lmErr.message : String(lmErr)}`);
      }
    }
    const errBody = await fetchJsonSafe(res);
    throw new Error(errBody?.error?.message || `Upstream failed: ${res.status}`);
  }

  const data = await res.json();
  
  // [DEBUG] Log the full response
  // console.log('%c >>> [DIRECT] RAW GEMINI RESPONSE:', 'color: #0f0; font-weight: bold;', JSON.stringify(data, null, 2));

  const extracted = findGeneratedText(data);
  if (!extracted) throw new Error('No text generated by AI (direct)');

  const tokensUsed = data?.usageMetadata?.totalTokenCount ?? data?.usage?.totalTokens ?? undefined;
  return { text: String(extracted).trim(), model: modelPath, tokensUsed };
}

/***********************
 * WRAPPER & EXPORTS
 ***********************/
export async function continueWriting(context: string, config?: AIServiceConfig): Promise<AIResponse> {
  const dev = import.meta.env.DEV === true || import.meta.env.DEV === 'true';
  const hasKey = Boolean(import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || Boolean(config?.apiKey);
  if (dev && !hasKey) return mockContinueWriting(context);
  return continueWritingWithGemini(context, config);
}

export function validateAIConfig(config: AIServiceConfig | undefined): boolean {
  if (!config || !config.apiKey) return false;
  try {
    normalizeModelPath(config.model);
  } catch {
    return false;
  }
  return true;
}

export async function testAIConnection(config?: AIServiceConfig): Promise<boolean> {
  try {
    await continueWriting('Test connection', config);
    return true;
  } catch (e) {
    console.warn('testAIConnection failed', e);
    return false;
  }
}