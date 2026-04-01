import { HumanMessage } from "@langchain/core/messages";
import type { RecommendationStateType } from "../graph.ts";

export function extractQuestionNode(
  state: RecommendationStateType,
): Partial<RecommendationStateType> {
  const lastMessage = state.messages[state.messages.length - 1];

  if (!lastMessage || !(lastMessage instanceof HumanMessage)) {
    return { error: "No question provided" };
  }

  const question = lastMessage.text;

  if (!question || question.length < 3) {
    return {
      error: "Question is too short. Please provide a more detailed question.",
    };
  }

  return { question };
}
