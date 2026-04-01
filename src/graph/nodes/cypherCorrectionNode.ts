import type { RecommendationStateType } from "../graph.ts";
import type { LlmService } from "../../services/llmService.ts";
import {
  cypherCorrectionSchema,
  buildCypherCorrectionPrompt,
} from "../../prompts/cypherCorrection.ts";

export function createCypherCorrectionNode(llmService: LlmService) {
  return async function cypherCorrectionNode(
    state: RecommendationStateType,
  ): Promise<Partial<RecommendationStateType>> {
    const prompt = buildCypherCorrectionPrompt(
      state.query,
      state.validationError,
    );
    const result = await llmService.invoke(prompt, cypherCorrectionSchema);

    return {
      query: result.correctedQuery,
      needsCorrection: false,
    };
  };
}
