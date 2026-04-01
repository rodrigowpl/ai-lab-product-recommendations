import "dotenv/config";

export const config = {
  neo4j: {
    uri: process.env.NEO4J_URI ?? "bolt://localhost:7687",
    user: process.env.NEO4J_USER ?? "neo4j",
    password: process.env.NEO4J_PASSWORD ?? "password",
  },
  llm: {
    apiKey: process.env.OPENROUTER_API_KEY ?? "",
    baseUrl: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
    model: process.env.LLM_MODEL ?? "gpt-4o-mini",
    temperature: Number(process.env.LLM_TEMPERATURE ?? "0"),
  },
  langsmith: {
    apiKey: process.env.LANGSMITH_API_KEY ?? "",
    project: process.env.LANGSMITH_PROJECT ?? "Product Recommendations",
    tracingEnabled: process.env.LANGCHAIN_TRACING === "true",
  },
} as const;
