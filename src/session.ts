import * as vscode from "vscode";
import { ModelFamily, PipelineConfig } from "./types";
import { getConfig, getAvailableModels, AvailableModel } from "./models";

/* ================================================================== */
/*  Session overrides — live until VS Code window reloads              */
/* ================================================================== */

export interface SessionOverrides {
  discussionModelA?: ModelFamily;
  discussionModelB?: ModelFamily;
  codingModel?: ModelFamily;
  reviewModel?: ModelFamily;
  skipDiscussion?: boolean;
  discussionRounds?: number;
}

let _overrides: SessionOverrides = {};

export function getSessionOverrides(): SessionOverrides {
  return { ..._overrides };
}

export function updateSession(patch: Partial<SessionOverrides>): void {
  _overrides = { ..._overrides, ...patch };
}

export function resetSession(): void {
  _overrides = {};
}

/* ================================================================== */
/*  Effective config (VS Code settings + session overrides)            */
/* ================================================================== */

export type EffectiveConfig = PipelineConfig & { skipDiscussion: boolean };

/** Merge VS Code settings with session overrides. */
export function getEffectiveConfig(): EffectiveConfig {
  const base = getConfig();
  return {
    ...base,
    discussionModelA: _overrides.discussionModelA ?? base.discussionModelA,
    discussionModelB: _overrides.discussionModelB ?? base.discussionModelB,
    codingModel: _overrides.codingModel ?? base.codingModel,
    reviewModel: _overrides.reviewModel ?? base.reviewModel,
    discussionRounds: _overrides.discussionRounds ?? base.discussionRounds,
    skipDiscussion: _overrides.skipDiscussion ?? false,
  };
}

/* ================================================================== */
/*  Quick-pick helpers                                                 */
/* ================================================================== */

interface ModelPickItem extends vscode.QuickPickItem {
  family: ModelFamily;
}

/** Vendor icons for quick-pick labels. */
function modelIcon(model: AvailableModel): string {
  const fam = model.family.toLowerCase();
  if (fam.includes("claude")) { return "$(sparkle)"; }
  if (fam.includes("gemini")) { return "$(flame)"; }
  if (fam.includes("o1") || fam.includes("o3") || fam.includes("o4")) { return "$(lightbulb)"; }
  if (fam.includes("mini")) { return "$(zap)"; }
  return "$(hubot)";
}

/** Fetch all available Copilot models and format as quick-pick items. */
async function modelPickItems(current: ModelFamily): Promise<ModelPickItem[]> {
  const available = await getAvailableModels();

  if (available.length === 0) {
    // Fallback: show just the current value so the user isn't stuck
    return [
      {
        label: `$(hubot) ${current}`,
        family: current,
        description: "(no models discovered — using current)",
      },
    ];
  }

  return available.map((m) => {
    const isCurrent = m.family === current;
    return {
      label: `${modelIcon(m)} ${m.name || m.family}`,
      family: m.family,
      description: isCurrent
        ? `${m.family}  ← current`
        : m.family,
      detail: `${m.vendor} · ${Math.round(m.maxInputTokens / 1000)}k context`,
    };
  });
}

/* ================================================================== */
/*  Interactive setup flow (called by /setup)                          */
/* ================================================================== */

/** Full interactive setup — returns `true` if the user completed it. */
export async function runSetupFlow(): Promise<boolean> {
  const cfg = getEffectiveConfig();

  /* ---- Step 1: Discussion toggle ---- */
  interface ToggleItem extends vscode.QuickPickItem {
    skip: boolean;
  }
  const toggleItems: ToggleItem[] = [
    {
      label: "$(comment) Enable Discussion",
      description: "Architect + Engineer debate before coding",
      skip: false,
    },
    {
      label: "$(debug-step-over) Skip Discussion",
      description: "Go straight to coding",
      skip: true,
    },
  ];

  const togglePick = await vscode.window.showQuickPick(toggleItems, {
    title: "Pipeline Setup (1/5) — Discussion Phase",
    placeHolder: cfg.skipDiscussion ? "Currently: skipped" : "Currently: enabled",
  });
  if (!togglePick) {
    return false;
  }
  updateSession({ skipDiscussion: togglePick.skip });

  const showDiscussion = !togglePick.skip;
  const totalSteps = showDiscussion ? 5 : 3;
  let step = 1;

  /* ---- Steps 2–3: Discussion models (only when discussion enabled) ---- */
  if (showDiscussion) {
    step++;
    const archPick = await vscode.window.showQuickPick(
      modelPickItems(cfg.discussionModelA),
      {
        title: `Pipeline Setup (${step}/${totalSteps}) — Architect Model`,
        placeHolder: `Current: ${cfg.discussionModelA}`,
      }
    );
    if (!archPick) {
      return false;
    }
    updateSession({ discussionModelA: archPick.family });

    step++;
    const engPick = await vscode.window.showQuickPick(
      modelPickItems(cfg.discussionModelB),
      {
        title: `Pipeline Setup (${step}/${totalSteps}) — Engineer Model`,
        placeHolder: `Current: ${cfg.discussionModelB}`,
      }
    );
    if (!engPick) {
      return false;
    }
    updateSession({ discussionModelB: engPick.family });
  }

  /* ---- Coding model ---- */
  step++;
  const codePick = await vscode.window.showQuickPick(
    modelPickItems(cfg.codingModel),
    {
      title: `Pipeline Setup (${step}/${totalSteps}) — Coding Model`,
      placeHolder: `Current: ${cfg.codingModel}`,
    }
  );
  if (!codePick) {
    return false;
  }
  updateSession({ codingModel: codePick.family });

  /* ---- Review model ---- */
  step++;
  const revPick = await vscode.window.showQuickPick(
    modelPickItems(cfg.reviewModel),
    {
      title: `Pipeline Setup (${step}/${totalSteps}) — Review Model`,
      placeHolder: `Current: ${cfg.reviewModel}`,
    }
  );
  if (!revPick) {
    return false;
  }
  updateSession({ reviewModel: revPick.family });

  return true;
}

/* ================================================================== */
/*  Model picker for a single stage (used by button commands)          */
/* ================================================================== */

export async function pickModelForStage(
  stage: "architect" | "engineer" | "coding" | "review"
): Promise<void> {
  const cfg = getEffectiveConfig();

  const currentMap: Record<string, ModelFamily> = {
    architect: cfg.discussionModelA,
    engineer: cfg.discussionModelB,
    coding: cfg.codingModel,
    review: cfg.reviewModel,
  };
  const keyMap: Record<string, keyof SessionOverrides> = {
    architect: "discussionModelA",
    engineer: "discussionModelB",
    coding: "codingModel",
    review: "reviewModel",
  };

  const pick = await vscode.window.showQuickPick(
    modelPickItems(currentMap[stage]),
    {
      title: `Select model for ${stage}`,
      placeHolder: `Current: ${currentMap[stage]}`,
    }
  );

  if (pick) {
    updateSession({ [keyMap[stage]]: pick.family });
    vscode.window.showInformationMessage(
      `Pipeline: ${stage} model → ${pick.family}`
    );
  }
}

/* ================================================================== */
/*  Markdown helpers (rendered into chat)                              */
/* ================================================================== */

/** Full config summary table. */
export function configSummary(): string {
  const c = getEffectiveConfig();
  const lines: string[] = [];

  lines.push("## ⚙️ Pipeline Configuration\n");
  lines.push("| Stage | Model | Status |");
  lines.push("|:------|:------|:-------|");

  if (c.skipDiscussion) {
    lines.push("| 💬 Discussion | — | ⏭️ Skipped |");
  } else {
    lines.push(`| 💬 Architect | \`${c.discussionModelA}\` | ✅ |`);
    lines.push(`| 💬 Engineer  | \`${c.discussionModelB}\` | ✅ |`);
    lines.push(`| 💬 Rounds    | ${c.discussionRounds} | — |`);
  }
  lines.push(`| 🛠️ Coding    | \`${c.codingModel}\` | ✅ |`);
  lines.push(
    `| 🔍 Review    | \`${c.reviewModel}\` | ${c.autoReview ? "✅ Auto" : "⏭️ Manual"} |`
  );

  return lines.join("\n");
}

/** Compact one-liner shown at the start of every pipeline run. */
export function pipelineHeader(command: string): string {
  const c = getEffectiveConfig();
  const stages: string[] = [];

  switch (command) {
    case "plan":
      stages.push(
        `💬 \`${c.discussionModelA}\` ↔ \`${c.discussionModelB}\``
      );
      break;

    case "review":
      stages.push(`🔍 \`${c.reviewModel}\``);
      break;

    case "code":
      stages.push(`🛠️ \`${c.codingModel}\``);
      if (c.autoReview) {
        stages.push(`🔍 \`${c.reviewModel}\``);
      }
      break;

    default: // full pipeline
      if (!c.skipDiscussion) {
        stages.push(
          `💬 \`${c.discussionModelA}\` ↔ \`${c.discussionModelB}\``
        );
      }
      stages.push(`🛠️ \`${c.codingModel}\``);
      if (c.autoReview) {
        stages.push(`🔍 \`${c.reviewModel}\``);
      }
      break;
  }

  return `> **Pipeline:** ${stages.join(" → ")}\n\n`;
}
