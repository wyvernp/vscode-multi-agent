import * as vscode from "vscode";

/* ------------------------------------------------------------------ */
/*  Configuration                                                      */
/* ------------------------------------------------------------------ */

/** Model family identifier — any string supported by Copilot. */
export type ModelFamily = string;

/** Categories the review agent can focus on. */
export type ReviewCategory = "quality" | "security" | "performance" | "testing";

/** Resolved extension settings (pipeline.*). */
export interface PipelineConfig {
  discussionModelA: ModelFamily;
  discussionModelB: ModelFamily;
  codingModel: ModelFamily;
  reviewModel: ModelFamily;
  discussionRounds: number;
  autoReview: boolean;
  reviewFocus: ReviewCategory[];
}

/* ------------------------------------------------------------------ */
/*  Discussion types                                                   */
/* ------------------------------------------------------------------ */

export interface DiscussionRound {
  round: number;
  modelAResponse: string;
  modelBResponse: string;
  consensusReached: boolean;
}

export interface DiscussionResult {
  rounds: DiscussionRound[];
  agreedPlan: string;
  totalRounds: number;
  earlyConsensus: boolean;
}

/* ------------------------------------------------------------------ */
/*  Coding types                                                       */
/* ------------------------------------------------------------------ */

export interface CodingResult {
  code: string;
  modelFamily: string;
}

/* ------------------------------------------------------------------ */
/*  Review types                                                       */
/* ------------------------------------------------------------------ */

export interface ReviewResult {
  review: string;
  modelFamily: string;
}

/* ------------------------------------------------------------------ */
/*  Pipeline result (stored in ChatResult.metadata)                    */
/* ------------------------------------------------------------------ */

export interface PipelineMetadata {
  command: string;
  discussion?: DiscussionResult;
  coding?: CodingResult;
  review?: ReviewResult;
}

/* ------------------------------------------------------------------ */
/*  Workspace context gathered before pipeline starts                  */
/* ------------------------------------------------------------------ */

export interface WorkspaceContext {
  /** Active editor file content (if any). */
  activeFileContent?: string;
  /** Active editor file language ID. */
  activeFileLanguage?: string;
  /** Active editor file URI. */
  activeFileUri?: vscode.Uri;
  /** Selected text in the active editor (if any). */
  selection?: string;
  /** File references attached by the user via #file. */
  fileReferences: Array<{ uri: vscode.Uri; content: string }>;
  /** Current workspace folder names. */
  workspaceFolders: string[];
}
