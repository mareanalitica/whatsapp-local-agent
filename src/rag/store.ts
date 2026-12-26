// pgvector store. Hybrid search: vector similarity plus full-text
// keyword match, fused with reciprocal rank fusion. Keyword search
// catches exact names and codes that embeddings blur.
import { Pool } from 'pg';
import type { Chunk } from './chunking.js';

export interface RetrievedChunk extends Chunk {
  score: number;
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function ensureSchema(dimensions: number) {
  await pool.query('CREATE EXTENSION IF NOT EXISTS vector');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS document_chunks (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      heading TEXT NOT NULL,
      text TEXT NOT NULL,
      embedding vector(${dimensions}) NOT NULL,
      search_vector tsvector GENERATED ALWAYS AS
        (to_tsvector('portuguese', heading || ' ' || text)) STORED
    )`);
  await pool.query(
    'CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx ' +
      'ON document_chunks USING hnsw (embedding vector_cosine_ops)',
  );
  await pool.query(
    'CREATE INDEX IF NOT EXISTS document_chunks_search_idx ' +
      'ON document_chunks USING gin (search_vector)',
  );
}

export async function upsertChunks(chunks: Chunk[], embeddings: number[][]) {
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    await pool.query(
      `INSERT INTO document_chunks (id, source, heading, text, embedding)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET text = EXCLUDED.text, embedding = EXCLUDED.embedding`,
      [chunk.id, chunk.source, chunk.heading, chunk.text, JSON.stringify(embeddings[i])],
    );
  }
}

export async function hybridSearch(
  query: string,
  queryEmbedding: number[],
  limit = 5,
): Promise<RetrievedChunk[]> {
  const { rows } = await pool.query(
    `WITH vector_hits AS (
       SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> $1) AS rank
       FROM document_chunks ORDER BY embedding <=> $1 LIMIT 20
     ),
     keyword_hits AS (
       SELECT id, ROW_NUMBER() OVER (
         ORDER BY ts_rank(search_vector, plainto_tsquery('portuguese', $2)) DESC
       ) AS rank
       FROM document_chunks
       WHERE search_vector @@ plainto_tsquery('portuguese', $2)
       LIMIT 20
     )
     SELECT c.id, c.source, c.heading, c.text,
            COALESCE(1.0 / (60 + v.rank), 0) + COALESCE(1.0 / (60 + k.rank), 0) AS score
     FROM document_chunks c
     LEFT JOIN vector_hits v ON v.id = c.id
     LEFT JOIN keyword_hits k ON k.id = c.id
     WHERE v.id IS NOT NULL OR k.id IS NOT NULL
     ORDER BY score DESC
     LIMIT $3`,
    [JSON.stringify(queryEmbedding), query, limit],
  );
  return rows;
}
