import { z } from "zod";
import { GRAPH_SCHEMA } from "./recommendationsContext.ts";

export const cypherCorrectionSchema = z.object({
  correctedQuery: z.string().describe("The corrected Cypher query"),
  explanation: z
    .string()
    .describe("What was wrong and how it was fixed"),
});

export function buildCypherCorrectionPrompt(
  originalQuery: string,
  error: string,
): string {
  return `You are a Cypher query debugger. Fix the broken query below.

${GRAPH_SCHEMA}

## Broken Query
${originalQuery}

## Error
${error}

Fix the query so it executes correctly. Use ONLY the node labels, relationship types, and properties defined in the schema above.`;
}
