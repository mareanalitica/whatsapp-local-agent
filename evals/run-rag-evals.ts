// RAG eval gate. Three checks per case:
// 1. Retrieval: the expected source is among the citations.
// 2. Faithfulness proxy: required facts appear in the answer.
// 3. Refusal: questions outside the documents are not answered
//    from model memory.
// Scores go to Langfuse so models and prompts can be compared
// over time. The process exits 1 below the gate, for CI.
import { readFileSync } from 'node:fs';
import { answerWithCitations } from '../src/rag/answer.js';
import { langfuse, flushTraces } from '../src/observability/langfuse.js';

interface RagCase {
  question: string;
  expectedSource: string | null;
  mustMention: string[];
}

const cases: RagCase[] = JSON.parse(
  readFileSync(new URL('./rag-dataset.json', import.meta.url), 'utf8'),
);

let total = 0;
for (const testCase of cases) {
  const result = await answerWithCitations(testCase.question);
  const retrievalOk =
    testCase.expectedSource === null
      ? !result.grounded
      : result.citations.some((c) => c.source === testCase.expectedSource);
  const factsOk = testCase.mustMention.every((term) =>
    result.answer.toLowerCase().includes(term.toLowerCase()),
  );
  const score = retrievalOk && factsOk ? 1 : 0;
  total += score;

  const trace = langfuse.trace({ name: 'rag-eval', input: testCase.question });
  trace.score({ name: 'rag-case', value: score });

  console.log(`${score}  ${testCase.question}`);
}

const average = total / cases.length;
console.log(`RAG eval average: ${average.toFixed(2)} (gate: 0.80)`);
await flushTraces();
if (average < 0.8) process.exit(1);
