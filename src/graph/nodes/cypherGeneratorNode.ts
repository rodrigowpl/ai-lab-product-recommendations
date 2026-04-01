import type { RecommendationStateType } from "../graph.ts";
import type { LlmService } from "../../services/llmService.ts";
import {
  cypherGeneratorSchema,
  buildCypherGeneratorPrompt,
} from "../../prompts/cypherGenerator.ts";

export function createCypherGeneratorNode(llmService: LlmService) {
  return async function cypherGeneratorNode(
    state: RecommendationStateType,
  ): Promise<Partial<RecommendationStateType>> {
    const question =
      state.isMultiStep && state.subQuestions.length > 0
        ? state.subQuestions[state.currentStep]
        : state.question;

    const prompt = buildCypherGeneratorPrompt(question);
    const result = await llmService.invoke(prompt, cypherGeneratorSchema);

    return {
      query: result.query,
      originalQuery: result.query,
      needsCorrection: false,
      correctionAttempts: 0,
      validationError: "",
    };
  };
}
