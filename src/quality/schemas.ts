// Every structured model output is validated. On failure the model
// retries with the validation error in the prompt, bounded attempts.
import { z } from 'zod';

export const RouterDecision = z.object({
  intent: z.enum(['question', 'tool_call', 'smalltalk']),
  toolName: z.string().nullable(),
  reasoning: z.string(),
});

export const CriticScore = z.object({
  score: z.number().min(0).max(1),
  answeredQuestion: z.boolean(),
  usedToolData: z.boolean(),
  issues: z.array(z.string()),
});

export type RouterDecision = z.infer<typeof RouterDecision>;
export type CriticScore = z.infer<typeof CriticScore>;

export const MIN_CRITIC_SCORE = 0.7;
export const MAX_CORRECTION_ATTEMPTS = 2;
