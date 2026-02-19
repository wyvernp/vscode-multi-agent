import * as vscode from "vscode";
import { PipelineConfig, ReviewResult } from "./types";
import { selectModel, sendAndCollect } from "./models";
import { reviewSystemPrompt, reviewUserPrompt } from "./prompts";

/**
 * Run the review agent.
 *
 * Receives the generated code (and optionally the plan & original
 * request) and streams a comprehensive review to the chat UI.
 */
export async function runReview(
  code: string,
  config: PipelineConfig,
  fallbackModel: vscode.LanguageModelChat,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken,
  plan?: string,
  userPrompt?: string
): Promise<ReviewResult> {
  const model = await selectModel(config.reviewModel, fallbackModel);

  stream.progress(`Review agent (${model.family}) is analysing the code…`);
  stream.markdown("\n\n---\n\n## 🔍 Code Review\n\n");

  const messages: vscode.LanguageModelChatMessage[] = [
    vscode.LanguageModelChatMessage.User(
      reviewSystemPrompt(config.reviewFocus)
    ),
    vscode.LanguageModelChatMessage.User(
      reviewUserPrompt(code, plan, userPrompt)
    ),
  ];

  const review = await sendAndCollect(model, messages, token, stream);

  return { review, modelFamily: model.family };
}
