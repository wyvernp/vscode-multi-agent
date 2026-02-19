import * as vscode from "vscode";
import { ModelFamily, PipelineConfig, ReviewCategory } from "./types";

/* ------------------------------------------------------------------ */
/*  Read extension settings                                            */
/* ------------------------------------------------------------------ */

export function getConfig(): PipelineConfig {
  const cfg = vscode.workspace.getConfiguration("pipeline");
  return {
    discussionModelA: cfg.get<ModelFamily>("discussionModelA", "gpt-4o"),
    discussionModelB: cfg.get<ModelFamily>(
      "discussionModelB",
      "claude-3.5-sonnet"
    ),
    codingModel: cfg.get<ModelFamily>("codingModel", "gpt-4o"),
    reviewModel: cfg.get<ModelFamily>("reviewModel", "o1"),
    discussionRounds: cfg.get<number>("discussionRounds", 4),
    autoReview: cfg.get<boolean>("autoReview", true),
    reviewFocus: cfg.get<ReviewCategory[]>("reviewFocus", [
      "quality",
      "security",
      "performance",
      "testing",
    ]),
  };
}

/* ------------------------------------------------------------------ */
/*  Model selection via GitHub Copilot                                 */
/* ------------------------------------------------------------------ */

/**
 * Select a Copilot model by family name.
 *
 * Falls back to the model the user already selected in the Chat
 * dropdown (`fallback`) when the requested family isn't available.
 */
export async function selectModel(
  family: ModelFamily,
  fallback: vscode.LanguageModelChat
): Promise<vscode.LanguageModelChat> {
  try {
    const models = await vscode.lm.selectChatModels({
      vendor: "copilot",
      family,
    });
    if (models.length > 0) {
      return models[0];
    }
  } catch {
    // Model family not available — fall through to fallback.
  }
  return fallback;
}

/* ------------------------------------------------------------------ */
/*  Helpers for streaming LLM responses                                */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Discover all available Copilot models                              */
/* ------------------------------------------------------------------ */

export interface AvailableModel {
  family: string;
  id: string;
  name: string;
  vendor: string;
  version: string;
  maxInputTokens: number;
}

/**
 * Query the VS Code LM API for every Copilot model the user has
 * access to right now. Returns them sorted alphabetically by family.
 */
export async function getAvailableModels(): Promise<AvailableModel[]> {
  try {
    const models = await vscode.lm.selectChatModels({ vendor: "copilot" });
    const seen = new Set<string>();
    const result: AvailableModel[] = [];

    for (const m of models) {
      // De-duplicate by family (there can be multiple versions)
      if (seen.has(m.family)) {
        continue;
      }
      seen.add(m.family);
      result.push({
        family: m.family,
        id: m.id,
        name: m.name,
        vendor: m.vendor,
        version: m.version,
        maxInputTokens: m.maxInputTokens,
      });
    }

    result.sort((a, b) => a.family.localeCompare(b.family));
    return result;
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/*  Helpers for streaming LLM responses                                */
/* ------------------------------------------------------------------ */

/**
 * Send a request to a model and accumulate the full text response.
 *
 * Optionally streams each fragment to the chat UI via `stream`.
 */
export async function sendAndCollect(
  model: vscode.LanguageModelChat,
  messages: vscode.LanguageModelChatMessage[],
  token: vscode.CancellationToken,
  stream?: vscode.ChatResponseStream
): Promise<string> {
  const response = await model.sendRequest(messages, {}, token);
  let buffer = "";
  for await (const fragment of response.text) {
    buffer += fragment;
    if (stream) {
      stream.markdown(fragment);
    }
  }
  return buffer;
}
