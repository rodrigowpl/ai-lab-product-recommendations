import { AIMessage } from "@langchain/core/messages";
import type { RecommendationStateType } from "../graph.ts";
import type { LlmService } from "../../services/llmService.ts";
import {
  analyticalResponseSchema,
  buildAnalyticalResponsePrompt,
} from "../../prompts/analyticalResponse.ts";

export function createAnalyticalResponseNode(llmService: LlmService) {
  return async function analyticalResponseNode(
    state: RecommendationStateType,
  ): Promise<Partial<RecommendationStateType>> {
    const queryResults = state.isMultiStep ? state.subResults : state.dbResults;
    const queries = state.isMultiStep ? state.subQueries : state.query;

    const prompt = buildAnalyticalResponsePrompt(
      state.question,
      queryResults,
      queries,
    );
    const result = await llmService.invoke(prompt, analyticalResponseSchema);

    return {
      messages: [new AIMessage(result.answer)],
      answer: result.answer,
      followUpQuestions: result.followUpQuestions,
    };
  };
}
