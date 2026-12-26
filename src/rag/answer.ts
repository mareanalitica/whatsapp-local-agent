// Grounded answering: the model only answers from retrieved chunks
// and must cite the source of every claim. No chunk above the score
// floor means the assistant says it does not know, instead of
// inventing an answer.
import { strongProvider } from '../providers/index.js';
import { embeddingProvider } from './embeddings.js';
import { hybridSearch, type RetrievedChunk } from './store.js';

export interface GroundedAnswer {
  answer: string;
  citations: Array<{ source: string; heading: string }>;
  grounded: boolean;
}

const MIN_SCORE = 0.012;

export async function answerWithCitations(question: string): Promise<GroundedAnswer> {
  const embeddings = embeddingProvider();
  const [queryEmbedding] = await embeddings.embed([question]);
  const chunks = (await hybridSearch(question, queryEmbedding)).filter(
    (chunk) => chunk.score >= MIN_SCORE,
  );

  if (chunks.length === 0) {
    return {
      answer: 'I do not have that in my documents yet.',
      citations: [],
      grounded: false,
    };
  }

  const context = chunks
    .map((chunk, i) => `[${i + 1}] (${chunk.source}, ${chunk.heading})\n${chunk.text}`)
    .join('\n\n');

  const provider = strongProvider();
  const completion = await provider.client.chat.completions.create({
    model: provider.model,
    messages: [
      {
        role: 'system',
        content:
          'Answer only from the context. Cite every claim with its bracket ' +
          'number, like [1]. If the context does not answer the question, ' +
          'say so. Never invent facts.',
      },
      { role: 'user', content: `Context:\n${context}\n\nQuestion: ${question}` },
    ],
  });

  return {
    answer: completion.choices[0].message.content ?? '',
    citations: chunks.map((chunk: RetrievedChunk) => ({
      source: chunk.source,
      heading: chunk.heading,
    })),
    grounded: true,
  };
}
