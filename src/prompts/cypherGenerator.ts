import { z } from "zod";
import { GRAPH_SCHEMA, CYPHER_EXAMPLES } from "./recommendationsContext.ts";

export const cypherGeneratorSchema = z.object({
  query: z.string().describe("The Cypher query to execute against Neo4j"),
  explanation: z
    .string()
    .describe("Brief explanation of what this query does"),
});

export function buildCypherGeneratorPrompt(question: string): string {
  return `You are a Cypher query generator for a Neo4j product analytics database.

${GRAPH_SCHEMA}

${CYPHER_EXAMPLES}

Generate a Cypher query to answer the following question. Use the schema and examples above as reference.

Important rules:
- Use ONLY the node labels, relationship types, and properties defined in the schema
- For revenue calculations, only include orders with status = 'paid'
- For refund rate, use: (refunded orders / total orders) * 100
- Always include meaningful aliases in RETURN clauses
- Use ORDER BY and LIMIT for ranking questions
- When filtering by category or product name, use case-insensitive CONTAINS or toLower()
- When a customer name is mentioned, use CONTAINS for flexible matching

Question: "${question}"

Generate the Cypher query.`;
}
