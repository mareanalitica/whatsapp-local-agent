// Embeddings behind the same provider idea as chat: OpenAI in
// production, a local Ollama model for development. The vector
// dimension must match the pgvector column, so it is config, not code.
import OpenAI from 'openai';

export interface EmbeddingProvider {
  name: string;
  model: string;
  dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

function provider(baseURL: string | undefined, apiKey: string, model: string, dimensions: number, name: string): EmbeddingProvider {
  const client = new OpenAI({ baseURL, apiKey });
  return {
    name,
    model,
    dimensions,
    async embed(texts) {
      const response = await client.embeddings.create({ model, input: texts });
      return response.data.map((item) => item.embedding);
    },
  };
}

export function embeddingProvider(): EmbeddingProvider {
  if (process.env.EMBEDDING_PROVIDER === 'ollama') {
    return provider(
      process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
      'ollama',
      process.env.OLLAMA_EMBEDDING_MODEL ?? 'nomic-embed-text',
      768,
      'ollama',
    );
  }
  return provider(
    undefined,
    process.env.OPENAI_API_KEY ?? '',
    process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',
    1536,
    'openai',
  );
}
