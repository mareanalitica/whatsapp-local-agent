// Eval gate: runs the dataset through the graph and fails when the
// average critic score drops below the threshold. Wire this into CI
// so a prompt change that hurts quality does not merge.
import { readFileSync } from 'node:fs';
import { assistantGraph } from '../src/graph/index.js';
import { MIN_CRITIC_SCORE } from '../src/quality/schemas.js';

interface EvalCase {
  input: string;
  mustMention: string[];
}

const cases: EvalCase[] = JSON.parse(
  readFileSync(new URL('./dataset.json', import.meta.url), 'utf8'),
);

let total = 0;
for (const testCase of cases) {
  const result = await assistantGraph.invoke({
    conversationId: `eval-${Date.now()}`,
    userMessage: testCase.input,
  });
  const mentioned = testCase.mustMention.every((term) =>
    result.draftAnswer.toLowerCase().includes(term.toLowerCase()),
  );
  const score = mentioned ? (result.critic?.score ?? 0) : 0;
  total += score;
  console.log(`${score.toFixed(2)}  ${testCase.input}`);
}

const average = total / cases.length;
console.log(`Average score: ${average.toFixed(2)} (gate: ${MIN_CRITIC_SCORE})`);
if (average < MIN_CRITIC_SCORE) process.exit(1);
