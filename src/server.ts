import Fastify from "fastify";
import { HumanMessage } from "@langchain/core/messages";
import { Neo4jService } from "./services/neo4jService.ts";
import { LlmService } from "./services/llmService.ts";
import { createGraph } from "./graph/factory.ts";

export function createServer() {
  const app = Fastify({ logger: true });
  const neo4jService = new Neo4jService();
  const llmService = new LlmService();
  const graph = createGraph(neo4jService, llmService);

  app.post(
    "/recommendations",
    {
      schema: {
        body: {
          type: "object",
          required: ["question"],
          properties: {
            question: { type: "string", minLength: 3 },
          },
        },
      },
    },
    async (request, reply) => {
      const { question } = request.body as { question: string };

      try {
        const result = await graph.invoke({
          messages: [new HumanMessage(question)],
        });

        if (result.error) {
          return reply.status(200).send({
            answer: null,
            followUpQuestions: [],
            query: result.query || "",
            error: result.error,
          });
        }

        return reply.status(200).send({
          answer: result.answer,
          followUpQuestions: result.followUpQuestions,
          query: result.query || "",
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Internal server error";
        return reply.status(500).send({
          answer: null,
          followUpQuestions: [],
          query: "",
          error: message,
        });
      }
    },
  );

  app.addHook("onClose", async () => {
    await neo4jService.close();
  });

  return app;
}
