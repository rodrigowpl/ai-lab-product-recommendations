import { z } from "zod";

export const analyticalResponseSchema = z.object({
  answer: z
    .string()
    .describe(
      "A clear, analytical prose response that answers the question based on the data",
    ),
  followUpQuestions: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe("2-4 relevant follow-up questions the user might want to explore"),
});

export function buildAnalyticalResponsePrompt(
  question: string,
  queryResults: Record<string, unknown>[] | Record<string, unknown>[][],
  queries: string | string[],
): string {
  const resultsStr =
    Array.isArray(queries)
      ? (queries as string[])
          .map(
            (q, i) =>
              `Query ${i + 1}: ${q}\nResults: ${JSON.stringify((queryResults as Record<string, unknown>[][])[i], null, 2)}`,
          )
          .join("\n\n")
      : `Query: ${queries}\nResults: ${JSON.stringify(queryResults, null, 2)}`;

  return `You are a product analytics expert. Generate a clear, insightful analytical response.

## Original Question
"${question}"

## Query Results
${resultsStr}

Instructions:
- Provide a clear, data-backed analytical answer in prose form
- Include specific numbers and percentages from the results
- If the results are empty, clearly state that no data was found — do NOT hallucinate
- If the question seems outside the domain of product/sales/customer analytics, politely indicate that
- Suggest 2-4 relevant follow-up questions based on the data and context

Generate the analytical response.`;
}
