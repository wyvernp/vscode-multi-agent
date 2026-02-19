import * as vscode from "vscode";
import {
  DiscussionResult,
  DiscussionRound,
  PipelineConfig,
  WorkspaceContext,
} from "./types";
import { selectModel, sendAndCollect } from "./models";
import {
  discussionModelASystem,
  discussionModelBSystem,
  discussionInitialPrompt,
  discussionSummarizePrompt,
} from "./prompts";

/* ------------------------------------------------------------------ */
/*  Consensus detection                                                */
/* ------------------------------------------------------------------ */

const CONSENSUS_MARKER = /\bCONSENSUS\b/;

function hasConsensus(text: string): boolean {
  return CONSENSUS_MARKER.test(text);
}

/* ------------------------------------------------------------------ */
/*  Run the discussion phase                                           */
/* ------------------------------------------------------------------ */

/**
 * Two Copilot models debate back-and-forth until they reach consensus
 * (or hit the configured round limit). Returns the agreed plan.
 *
 * The full discussion is streamed to the user inside a collapsible
 * `<details>` block, followed by the summarised plan in the open.
 */
export async function runDiscussion(
  userPrompt: string,
  ctx: WorkspaceContext,
  config: PipelineConfig,
  fallbackModel: vscode.LanguageModelChat,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<DiscussionResult> {
  /* ---- Select models ---- */
  const modelA = await selectModel(config.discussionModelA, fallbackModel);
  const modelB = await selectModel(config.discussionModelB, fallbackModel);

  stream.progress(
    `Discussion: Architect (${modelA.family}) ↔ Engineer (${modelB.family}) — up to ${config.discussionRounds} rounds`
  );

  /* ---- Conversation histories for each model ---- */
  const historyA: vscode.LanguageModelChatMessage[] = [
    vscode.LanguageModelChatMessage.User(discussionModelASystem()),
  ];
  const historyB: vscode.LanguageModelChatMessage[] = [
    vscode.LanguageModelChatMessage.User(discussionModelBSystem()),
  ];

  // Seed Model A with the user's request
  historyA.push(
    vscode.LanguageModelChatMessage.User(
      discussionInitialPrompt(userPrompt, ctx)
    )
  );

  const rounds: DiscussionRound[] = [];
  let fullDiscussionLog = "";

  // Start the collapsible block
  stream.markdown("\n\n<details>\n<summary>💬 <b>Model Discussion</b> (click to expand)</summary>\n\n");

  for (let i = 1; i <= config.discussionRounds; i++) {
    if (token.isCancellationRequested) {
      break;
    }

    /* ---- Model A turn ---- */
    stream.progress(`Round ${i}/${config.discussionRounds} — Architect thinking…`);
    stream.markdown(`\n**Round ${i} — Architect (${modelA.family}):**\n\n`);

    const aResponse = await sendAndCollect(modelA, historyA, token, stream);

    fullDiscussionLog += `### Round ${i} — Architect (${modelA.family})\n${aResponse}\n\n`;

    // Feed A's response into B's history
    historyB.push(
      vscode.LanguageModelChatMessage.User(
        `The Architect proposed:\n\n${aResponse}\n\nPlease critique, improve, or agree.`
      )
    );

    /* ---- Model B turn ---- */
    if (token.isCancellationRequested) {
      break;
    }
    stream.progress(`Round ${i}/${config.discussionRounds} — Engineer thinking…`);
    stream.markdown(`\n\n**Round ${i} — Engineer (${modelB.family}):**\n\n`);

    const bResponse = await sendAndCollect(modelB, historyB, token, stream);

    fullDiscussionLog += `### Round ${i} — Engineer (${modelB.family})\n${bResponse}\n\n`;

    // Feed B's response back into A's history
    historyA.push(
      vscode.LanguageModelChatMessage.Assistant(aResponse)
    );
    historyA.push(
      vscode.LanguageModelChatMessage.User(
        `The Engineer responded:\n\n${bResponse}\n\nRefine the plan or agree.`
      )
    );

    // Also record B's own assistant turn
    historyB.push(
      vscode.LanguageModelChatMessage.Assistant(bResponse)
    );

    const consensusReached =
      hasConsensus(aResponse) && hasConsensus(bResponse);

    rounds.push({
      round: i,
      modelAResponse: aResponse,
      modelBResponse: bResponse,
      consensusReached,
    });

    if (consensusReached) {
      stream.markdown(
        `\n\n✅ *Consensus reached in round ${i}.*\n`
      );
      break;
    }
  }

  // Close the collapsible block
  stream.markdown("\n</details>\n\n");

  /* ---- Summarise the agreed plan ---- */
  stream.progress("Summarising the agreed plan…");

  const summariseModel = modelA; // use Architect model for the summary
  const summaryMessages: vscode.LanguageModelChatMessage[] = [
    vscode.LanguageModelChatMessage.User(
      discussionSummarizePrompt(fullDiscussionLog)
    ),
  ];

  stream.markdown("## 📋 Agreed Implementation Plan\n\n");
  const agreedPlan = await sendAndCollect(
    summariseModel,
    summaryMessages,
    token,
    stream
  );

  const earlyConsensus = rounds.some((r) => r.consensusReached);

  return {
    rounds,
    agreedPlan,
    totalRounds: rounds.length,
    earlyConsensus,
  };
}
