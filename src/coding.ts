import * as vscode from "vscode";
import { CodingResult, PipelineConfig, WorkspaceContext } from "./types";
import { selectModel, sendAndCollect } from "./models";
import { codingSystemPrompt, codingUserPrompt } from "./prompts";

/**
 * Run the coding agent.
 *
 * Takes the agreed plan (from discussion) or the raw user prompt,
 * sends it to the configured coding model, and streams the generated
 * code back to the chat UI.
 */
export async function runCoding(
  userPrompt: string,
  plan: string | undefined,
  ctx: WorkspaceContext,
  config: PipelineConfig,
  fallbackModel: vscode.LanguageModelChat,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<CodingResult> {
  const model = await selectModel(config.codingModel, fallbackModel);

  stream.progress(`Coding agent (${model.family}) is generating code…`);
  stream.markdown("\n\n---\n\n## 🛠️ Implementation\n\n");

  const messages: vscode.LanguageModelChatMessage[] = [
    vscode.LanguageModelChatMessage.User(codingSystemPrompt()),
    vscode.LanguageModelChatMessage.User(
      codingUserPrompt(userPrompt, plan, ctx)
    ),
  ];

  const code = await sendAndCollect(model, messages, token, stream);

  return { code, modelFamily: model.family };
}
