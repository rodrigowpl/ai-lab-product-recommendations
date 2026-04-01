import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import { config } from "../config.ts";

export class LlmService {
  private model: ChatOpenAI;

  constructor() {
    this.model = new ChatOpenAI({
      apiKey: config.llm.apiKey,
      model: config.llm.model,
      temperature: config.llm.temperature,
      configuration: {
        baseURL: config.llm.baseUrl,
      },
    });
  }

  async invoke<T extends z.ZodType>(
    prompt: string,
    schema: T,
  ): Promise<z.infer<T>> {
    const structured = this.model.withStructuredOutput(schema);
    try {
      return structured.invoke(prompt);
    } catch (error) {
      console.info(error);
    }
  }
}
