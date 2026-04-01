import { z } from "zod";
import { GRAPH_SCHEMA } from "./recommendationsContext.ts";

export const queryAnalyzerSchema = z.object({
  isMultiStep: z
    .boolean()
    .describe(
      "Whether this question requires multiple separate Cypher queries to answer",
    ),
  subQuestions: z
    .array(z.string())
    .describe(
      "If multi-step, the sub-questions to answer individually. Empty array if single-step.",
    ),
  reasoning: z
    .string()
    .describe("Brief explanation of why this is or isn't multi-step"),
});

export function buildQueryAnalyzerPrompt(question: string): string {
  return `You are a query complexity analyzer for a product analytics system.

${GRAPH_SCHEMA}

Analyze the following question and determine if it requires a single Cypher query or multiple separate queries.

A question is multi-step when:
- It asks about multiple distinct metrics that cannot be combined in one query (e.g., "Which products have high sales but also high refund rates?" requires both sales and refund data)
- It compares across different analytical dimensions

A question is single-step when:
- It asks about one metric (top sellers, refund rates, revenue, predictions)
- It can be answered with a single Cypher query

Question: "${question}"

Respond with the analysis.`;
}
