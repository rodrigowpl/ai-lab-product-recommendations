import type { RecommendationStateType } from "../graph.ts";
import type { LlmService } from "../../services/llmService.ts";
import {
  queryAnalyzerSchema,
  buildQueryAnalyzerPrompt,
} from "../../prompts/queryAnalyzer.ts";

export function createQueryPlannerNode(llmService: LlmService) {
  return async function queryPlannerNode(
    state: RecommendationStateType,
  ): Promise<Partial<RecommendationStateType>> {
    const prompt = buildQueryAnalyzerPrompt(state.question);
    const result = await llmService.invoke(prompt, queryAnalyzerSchema);

    return {
      isMultiStep: result.isMultiStep,
      subQuestions: result.subQuestions,
      currentStep: 0,
    };
  };
}
