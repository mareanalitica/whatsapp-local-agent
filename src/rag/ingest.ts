// CLI: npm run ingest -- docs/manual.md
import { readFileSync } from 'node:fs';
import { chunkDocument } from './chunking.js';
import { embeddingProvider } from './embeddings.js';
import { ensureSchema, upsertChunks } from './store.js';

const path = process.argv[2];
if (!path) throw new Error('Usage: npm run ingest -- <file.md>');

const embeddings = embeddingProvider();
await ensureSchema(embeddings.dimensions);

const chunks = chunkDocument(path, readFileSync(path, 'utf8'));
const vectors = await embeddings.embed(chunks.map((chunk) => chunk.text));
await upsertChunks(chunks, vectors);
console.log(`Ingested ${chunks.length} chunks from ${path} (${embeddings.name}/${embeddings.model})`);
process.exit(0);
