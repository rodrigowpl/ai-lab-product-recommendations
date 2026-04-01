import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import type { BaseMessage } from "@langchain/core/messages";

export const RecommendationState = Annotation.Root({
  // Input
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  question: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),

  // Cypher generation
  query: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  originalQuery: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),

  // Query execution
  dbResults: Annotation<Record<string, unknown>[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),

  // Self-correction
  correctionAttempts: Annotation<number>({
    reducer: (_, y) => y ?? 0,
    default: () => 0,
  }),
  validationError: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  needsCorrection: Annotation<boolean>({
    reducer: (_, y) => y ?? false,
    default: () => false,
  }),

  // Multi-step decomposition
  isMultiStep: Annotation<boolean>({
    reducer: (_, y) => y ?? false,
    default: () => false,
  }),
  subQuestions: Annotation<string[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),
  currentStep: Annotation<number>({
    reducer: (_, y) => y ?? 0,
    default: () => 0,
  }),
  subQueries: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  subResults: Annotation<Record<string, unknown>[][]>({
    reducer: (x: Record<string, unknown>[][], y: Record<string, unknown>[][]) => [...x, ...y],
    default: () => [],
  }),

  // Response
  answer: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  followUpQuestions: Annotation<string[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),

  // Error
  error: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
});

export type RecommendationStateType = typeof RecommendationState.State;
