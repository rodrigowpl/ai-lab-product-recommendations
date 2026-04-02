import { END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { RecommendationState } from "./graph.ts";
import type { RecommendationStateType } from "./graph.ts";
import { Neo4jService } from "../services/neo4jService.ts";
import { LlmService } from "../services/llmService.ts";
import { extractQuestionNode } from "./nodes/extractQuestionNode.ts";
import { createQueryPlannerNode } from "./nodes/queryPlannerNode.ts";
import { createCypherGeneratorNode } from "./nodes/cypherGeneratorNode.ts";
import { createCypherExecutorNode } from "./nodes/cypherExecutorNode.ts";
import { createCypherCorrectionNode } from "./nodes/cypherCorrectionNode.ts";
import { createAnalyticalResponseNode } from "./nodes/analyticalResponseNode.ts";

export function createGraph(
  neo4jService: Neo4jService,
  llmService: LlmService,
) {
  const queryPlannerNode = createQueryPlannerNode(llmService);
  const cypherGeneratorNode = createCypherGeneratorNode(llmService);
  const cypherExecutorNode = createCypherExecutorNode(neo4jService);
  const cypherCorrectionNode = createCypherCorrectionNode(llmService);
  const analyticalResponseNode = createAnalyticalResponseNode(llmService);

  const workflow = new StateGraph(RecommendationState)
    .addNode("extractQuestion", extractQuestionNode)
    .addNode("queryPlanner", queryPlannerNode)
    .addNode("cypherGenerator", cypherGeneratorNode)
    .addNode("cypherExecutor", cypherExecutorNode)
    .addNode("cypherCorrection", cypherCorrectionNode)
    .addNode("analyticalResponse", analyticalResponseNode)
    .addEdge(START, "extractQuestion")
    .addConditionalEdges(
      "extractQuestion",
      (state: RecommendationStateType) => {
        return state.error ? END : "queryPlanner";
      },
    )
    .addEdge("queryPlanner", "cypherGenerator")
    .addEdge("cypherGenerator", "cypherExecutor")
    .addConditionalEdges("cypherExecutor", (state: RecommendationStateType) => {
      if (state.error) return END;
      if (state.needsCorrection && state.correctionAttempts < 3) {
        return "cypherCorrection";
      }
      if (state.isMultiStep && state.currentStep < state.subQuestions.length) {
        return "cypherGenerator";
      }
      return "analyticalResponse";
    })
    .addEdge("cypherCorrection", "cypherExecutor")
    .addEdge("analyticalResponse", END);

  return workflow.compile();
}

// Default instance for LangGraph CLI
const neo4jService = new Neo4jService();
const llmService = new LlmService();
export const graph = createGraph(neo4jService, llmService);
