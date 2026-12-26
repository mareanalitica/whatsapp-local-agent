import { Annotation } from '@langchain/langgraph';
import type { CriticScore, RouterDecision } from '../quality/schemas.js';

export const AssistantState = Annotation.Root({
  conversationId: Annotation<string>(),
  userMessage: Annotation<string>(),
  decision: Annotation<RouterDecision | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  toolResult: Annotation<unknown>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  draftAnswer: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => '',
  }),
  critic: Annotation<CriticScore | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  attempts: Annotation<number>({
    reducer: (_prev, next) => next,
    default: () => 0,
  }),
});

export type AssistantStateType = typeof AssistantState.State;
