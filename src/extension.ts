import * as vscode from "vscode";
import { runDiscussion } from "./discussion";
import { runCoding } from "./coding";
import { runReview } from "./review";
import { PipelineMetadata, WorkspaceContext } from "./types";
import {
  getEffectiveConfig,
  runSetupFlow,
  resetSession,
  updateSession,
  pickModelForStage,
  configSummary,
  pipelineHeader,
} from "./session";

/* ================================================================== */
/*  Workspace context                                                  */
/* ================================================================== */

async function gatherContext(
  request: vscode.ChatRequest
): Promise<WorkspaceContext> {
  const editor = vscode.window.activeTextEditor;
  const ctx: WorkspaceContext = {
    fileReferences: [],
    workspaceFolders:
      vscode.workspace.workspaceFolders?.map((f) => f.name) ?? [],
  };

  if (editor) {
    ctx.activeFileUri = editor.document.uri;
    ctx.activeFileLanguage = editor.document.languageId;
    ctx.activeFileContent = editor.document.getText();
    const sel = editor.selection;
    if (!sel.isEmpty) {
      ctx.selection = editor.document.getText(sel);
    }
  }

  // Resolve #file references attached by the user
  if (request.references) {
    for (const ref of request.references) {
      if (ref.value && typeof ref.value === "object" && "uri" in (ref.value as any)) {
        const uri = (ref.value as { uri: vscode.Uri }).uri;
        try {
          const bytes = await vscode.workspace.fs.readFile(uri);
          ctx.fileReferences.push({
            uri,
            content: Buffer.from(bytes).toString("utf-8"),
          });
        } catch {
          // File unreadable — skip.
        }
      }
    }
  }

  return ctx;
}

/* ================================================================== */
/*  Pipeline handler                                                   */
/* ================================================================== */

const pipelineHandler: vscode.ChatRequestHandler = async (
  request: vscode.ChatRequest,
  chatContext: vscode.ChatContext,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<vscode.ChatResult> => {
  const config = getEffectiveConfig();
  const ctx = await gatherContext(request);
  const userPrompt = request.prompt;
  const fallbackModel = request.model;
  const command = request.command ?? ""; // "", "plan", "code", "review"

  const metadata: PipelineMetadata = { command };

  try {
    /* -------------------------------------------------------------- */
    /*  /setup — interactive configuration                             */
    /* -------------------------------------------------------------- */
    if (command === "setup") {
      const completed = await runSetupFlow();
      stream.markdown(configSummary());
      stream.markdown("\n\n");
      stream.markdown(
        completed
          ? "*Configuration updated.* Your next pipeline run will use these settings.\n\n"
          : "*Setup cancelled.* Configuration unchanged.\n\n"
      );
      stream.button({
        command: "pipeline.setup",
        title: "$(gear) Reconfigure",
      });
      stream.button({
        command: "pipeline.resetConfig",
        title: "$(refresh) Reset to Defaults",
      });
      return { metadata };
    }

    /* Show pipeline overview for execution commands */
    stream.markdown(pipelineHeader(command));

    /* -------------------------------------------------------------- */
    /*  /review — review only                                          */
    /* -------------------------------------------------------------- */
    if (command === "review") {
      const codeToReview =
        ctx.selection || ctx.activeFileContent || userPrompt;
      if (!codeToReview) {
        stream.markdown(
          "Please open a file or select code in the editor before using `/review`."
        );
        return { metadata };
      }
      metadata.review = await runReview(
        codeToReview,
        config,
        fallbackModel,
        stream,
        token,
        undefined,
        userPrompt
      );
      stream.button({ command: "pipeline.setup", title: "$(gear) Configure Pipeline" });
      return { metadata };
    }

    /* -------------------------------------------------------------- */
    /*  /plan — discussion only                                        */
    /* -------------------------------------------------------------- */
    if (command === "plan") {
      metadata.discussion = await runDiscussion(
        userPrompt,
        ctx,
        config,
        fallbackModel,
        stream,
        token
      );
      stream.button({ command: "pipeline.setup", title: "$(gear) Configure Pipeline" });
      return { metadata };
    }

    /* -------------------------------------------------------------- */
    /*  /code — code + review (skip discussion)                        */
    /* -------------------------------------------------------------- */
    if (command === "code") {
      metadata.coding = await runCoding(
        userPrompt,
        undefined,
        ctx,
        config,
        fallbackModel,
        stream,
        token
      );

      if (config.autoReview && !token.isCancellationRequested) {
        metadata.review = await runReview(
          metadata.coding.code,
          config,
          fallbackModel,
          stream,
          token,
          undefined,
          userPrompt
        );
      }
      stream.button({ command: "pipeline.setup", title: "$(gear) Configure Pipeline" });
      return { metadata };
    }

    /* -------------------------------------------------------------- */
    /*  Default — full pipeline: discuss → code → review               */
    /* -------------------------------------------------------------- */
    if (!config.skipDiscussion) {
      metadata.discussion = await runDiscussion(
        userPrompt,
        ctx,
        config,
        fallbackModel,
        stream,
        token
      );

      if (token.isCancellationRequested) {
        return { metadata };
      }
    }

    metadata.coding = await runCoding(
      userPrompt,
      metadata.discussion?.agreedPlan,
      ctx,
      config,
      fallbackModel,
      stream,
      token
    );

    if (
      config.autoReview &&
      !token.isCancellationRequested &&
      metadata.coding
    ) {
      metadata.review = await runReview(
        metadata.coding.code,
        config,
        fallbackModel,
        stream,
        token,
        metadata.discussion?.agreedPlan,
        userPrompt
      );
    }

    stream.button({ command: "pipeline.setup", title: "$(gear) Configure Pipeline" });
    return { metadata };
  } catch (err) {
    if (err instanceof vscode.LanguageModelError) {
      stream.markdown(
        `\n\n⚠️ **Model error**: ${err.message}\n\nTry selecting a different model in Settings → Pipeline.`
      );
    } else {
      stream.markdown(
        `\n\n⚠️ **Unexpected error**: ${(err as Error).message ?? String(err)}`
      );
    }
    return {
      metadata,
      errorDetails: {
        message: (err as Error).message ?? String(err),
      },
    };
  }
};

/* ================================================================== */
/*  Follow-up provider                                                 */
/* ================================================================== */

const followupProvider: vscode.ChatFollowupProvider = {
  provideFollowups(
    result: vscode.ChatResult,
    _context: vscode.ChatContext,
    _token: vscode.CancellationToken
  ): vscode.ChatFollowup[] {
    const meta = result.metadata as PipelineMetadata | undefined;
    if (!meta) {
      return [];
    }

    const followups: vscode.ChatFollowup[] = [];

    // After /plan → offer to start coding
    if (meta.command === "plan" && meta.discussion) {
      followups.push({
        prompt: "Now implement the plan from the discussion above",
        label: "▶️ Start Coding",
        command: "code",
      });
    }

    // After coding + review → offer to fix issues
    if (meta.review && meta.coding) {
      followups.push({
        prompt:
          "Apply the fixes suggested in the review above to the implementation",
        label: "🔧 Apply Fixes",
        command: "code",
      });
    }

    // After coding (with or without review) → offer to re-review
    if (meta.coding) {
      followups.push({
        prompt: "Review the implementation above again",
        label: "🔍 Review Again",
        command: "review",
      });
    }

    // After full pipeline or discussion → offer to re-discuss
    if (meta.discussion) {
      followups.push({
        prompt: "Re-discuss the approach with different perspectives",
        label: "💬 Re-Discuss",
        command: "plan",
      });
    }

    return followups;
  },
};

/* ================================================================== */
/*  Activate / Deactivate                                              */
/* ================================================================== */

export function activate(context: vscode.ExtensionContext) {
  const participant = vscode.chat.createChatParticipant(
    "multi-agent.pipeline",
    pipelineHandler
  );

  participant.iconPath = new vscode.ThemeIcon("rocket");
  participant.followupProvider = followupProvider;

  context.subscriptions.push(
    participant,
    vscode.commands.registerCommand("pipeline.setup", () => runSetupFlow()),
    vscode.commands.registerCommand("pipeline.toggleDiscussion", () => {
      const skip = getEffectiveConfig().skipDiscussion;
      updateSession({ skipDiscussion: !skip });
      vscode.window.showInformationMessage(
        `Pipeline: Discussion ${skip ? "enabled" : "disabled"} for next run`
      );
    }),
    vscode.commands.registerCommand("pipeline.resetConfig", () => {
      resetSession();
      vscode.window.showInformationMessage(
        "Pipeline: Configuration reset to VS Code settings"
      );
    }),
    vscode.commands.registerCommand(
      "pipeline.selectModel",
      (stage: string) =>
        pickModelForStage(
          stage as "architect" | "engineer" | "coding" | "review"
        )
    ),
  );
}

export function deactivate() {
  // Nothing to clean up.
}
