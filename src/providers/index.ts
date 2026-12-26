// One interface, many models. OpenAI is primary, Ollama is the local
// fallback. Swapping providers is a config change, not a code change.
import OpenAI from 'openai';

export interface ChatProvider {
  name: string;
  model: string;
  client: OpenAI;
}

export function strongProvider(): ChatProvider {
  return {
    name: 'openai',
    model: process.env.OPENAI_STRONG_MODEL ?? 'gpt-4o',
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
  };
}

export function cheapProvider(): ChatProvider {
  // Classification and routing do not need the strong model.
  return {
    name: 'openai',
    model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
  };
}

export function localProvider(): ChatProvider {
  // Ollama speaks the OpenAI API, so the same client works locally
  // with zero cost during development.
  return {
    name: 'ollama',
    model: process.env.OLLAMA_MODEL ?? 'gemma:2b',
    client: new OpenAI({
      baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
      apiKey: 'ollama',
    }),
  };
}

export async function withFallback<T>(
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  try {
    return await primary();
  } catch {
    return fallback();
  }
}
