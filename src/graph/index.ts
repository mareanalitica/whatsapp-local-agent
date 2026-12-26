// The graph: router -> planner/tool -> draft -> critic -> responder.
// A low critic score loops back to draft with the issues attached,
// bounded by MAX_CORRECTION_ATTEMPTS so nothing runs forever.
import { StateGraph, START, END } from '@langchain/langgraph';
import { AssistantState, type AssistantStateType } from './state.js';
import { cheapProvider, strongProvider } from '../providers/index.js';
import { executeTool, listTools } from '../tools/registry.js';
import {
  RouterDecision,
  CriticScore,
  MIN_CRITIC_SCORE,
  MAX_CORRECTION_ATTEMPTS,
} from '../quality/schemas.js';

async function structured<T>(
  provider: ReturnType<typeof cheapProvider>,
  system: string,
  user: string,
  parse: (value: unknown) => T,
): Promise<T> {
  let lastError = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const completion = await provider.client.chat.completions.create({
      model: provider.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: lastError ? `${user}\nFix this error: ${lastError}` : user },
      ],
    });
    try {
      return parse(JSON.parse(completion.choices[0].message.content ?? '{}'));
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(`Structured output failed after retries: ${lastError}`);
}

async function routerNode(state: AssistantStateType) {
  const tools = listTools().map((t) => `${t.name}: ${t.description}`).join('\n');
  const decision = await structured(
    cheapProvider(),
    `Classify the user message. Available tools:\n${tools}\nReply as JSON with intent, toolName and reasoning.`,
    state.userMessage,
    (value) => RouterDecision.parse(value),
  );
  return { decision };
}

async function toolNode(state: AssistantStateType) {
  if (!state.decision?.toolName) return { toolResult: null };
  const toolResult = await executeTool(state.decision.toolName, {});
  return { toolResult };
}

async function draftNode(state: AssistantStateType) {
  const provider = strongProvider();
  const issues = state.critic?.issues.join('; ') ?? '';
  const completion = await provider.client.chat.completions.create({
    model: provider.model,
    messages: [
      {
        role: 'system',
        content:
          'You are a personal assistant answering on WhatsApp. Be direct, ' +
          'use the tool data when present, never invent facts.' +
          (issues ? ` Fix these issues from the previous draft: ${issues}` : ''),
      },
      {
        role: 'user',
        content: state.toolResult
          ? `${state.userMessage}\nTool data: ${JSON.stringify(state.toolResult)}`
          : state.userMessage,
      },
    ],
  });
  return {
    draftAnswer: completion.choices[0].message.content ?? '',
    attempts: state.attempts + 1,
  };
}

async function criticNode(state: AssistantStateType) {
  const critic = await structured(
    cheapProvider(),
    'Score the draft answer from 0 to 1. Check: answered the question, ' +
      'used the tool data when present, no invented facts, right tone. ' +
      'Reply as JSON with score, answeredQuestion, usedToolData and issues.',
    `Question: ${state.userMessage}\nTool data: ${JSON.stringify(state.toolResult)}\nDraft: ${state.draftAnswer}`,
    (value) => CriticScore.parse(value),
  );
  return { critic };
}

function afterCritic(state: AssistantStateType) {
  const score = state.critic?.score ?? 0;
  if (score >= MIN_CRITIC_SCORE) return END;
  if (state.attempts >= MAX_CORRECTION_ATTEMPTS) return END;
  return 'draft';
}

export const assistantGraph = new StateGraph(AssistantState)
  .addNode('router', routerNode)
  .addNode('tool', toolNode)
  .addNode('draft', draftNode)
  // Node name cannot match the `critic` state channel.
  .addNode('review', criticNode)
  .addEdge(START, 'router')
  .addEdge('router', 'tool')
  .addEdge('tool', 'draft')
  .addEdge('draft', 'review')
  .addConditionalEdges('review', afterCritic)
  .compile();
