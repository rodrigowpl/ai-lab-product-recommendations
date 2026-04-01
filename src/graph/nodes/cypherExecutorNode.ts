import type { RecommendationStateType } from "../graph.ts";
import type { Neo4jService } from "../../services/neo4jService.ts";

export function createCypherExecutorNode(neo4jService: Neo4jService) {
  return async function cypherExecutorNode(
    state: RecommendationStateType,
  ): Promise<Partial<RecommendationStateType>> {
    try {
      const isValid = await neo4jService.validateQuery(state.query);

      if (!isValid) {
        return {
          needsCorrection: true,
          correctionAttempts: state.correctionAttempts + 1,
          validationError: "Query failed EXPLAIN validation",
        };
      }

      const results = await neo4jService.query(state.query);

      if (state.isMultiStep) {
        const nextStep = state.currentStep + 1;
        const hasMoreSteps = nextStep < state.subQuestions.length;

        return {
          subQueries: [state.query],
          subResults: [results],
          currentStep: nextStep,
          needsCorrection: false,
          dbResults: hasMoreSteps ? state.dbResults : results,
        };
      }

      return {
        dbResults: results,
        needsCorrection: false,
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown execution error";

      if (state.correctionAttempts < 3) {
        return {
          needsCorrection: true,
          correctionAttempts: state.correctionAttempts + 1,
          validationError: errorMessage,
        };
      }

      return {
        error: `Failed to execute query after ${state.correctionAttempts} attempts: ${errorMessage}`,
      };
    }
  };
}
