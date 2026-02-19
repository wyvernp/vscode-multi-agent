import { ReviewCategory, WorkspaceContext } from "./types";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function contextBlock(ctx: WorkspaceContext): string {
  const parts: string[] = [];

  if (ctx.workspaceFolders.length) {
    parts.push(`Workspace folders: ${ctx.workspaceFolders.join(", ")}`);
  }
  if (ctx.activeFileUri) {
    parts.push(
      `Active file: ${ctx.activeFileUri.fsPath} (${ctx.activeFileLanguage ?? "unknown"})`
    );
  }
  if (ctx.selection) {
    parts.push(`Selected text:\n\`\`\`\n${ctx.selection}\n\`\`\``);
  } else if (ctx.activeFileContent) {
    // Truncate very large files to keep the prompt manageable
    const maxLen = 12_000;
    const content =
      ctx.activeFileContent.length > maxLen
        ? ctx.activeFileContent.slice(0, maxLen) + "\n... (truncated)"
        : ctx.activeFileContent;
    parts.push(`Active file content:\n\`\`\`\n${content}\n\`\`\``);
  }
  for (const ref of ctx.fileReferences) {
    const maxLen = 8_000;
    const content =
      ref.content.length > maxLen
        ? ref.content.slice(0, maxLen) + "\n... (truncated)"
        : ref.content;
    parts.push(
      `Referenced file (${ref.uri.fsPath}):\n\`\`\`\n${content}\n\`\`\``
    );
  }

  return parts.length
    ? `\n<workspace_context>\n${parts.join("\n\n")}\n</workspace_context>\n`
    : "";
}

/* ------------------------------------------------------------------ */
/*  Discussion prompts                                                 */
/* ------------------------------------------------------------------ */

export function discussionModelASystem(): string {
  return `You are a **Senior Software Architect** participating in a technical design discussion.

Your role:
- Propose or refine an implementation plan.
- Consider architecture, design patterns, scalability, and maintainability.
- Identify risks, edge cases, and alternative approaches.
- Be specific: list files to create/modify, key functions, data structures.

Rules:
- Keep responses focused and structured (use numbered lists).
- When you fully agree with the current plan and have nothing to add, include the exact word CONSENSUS on its own line at the end of your response.
- Do NOT say CONSENSUS unless you genuinely believe the plan is complete and sound.`;
}

export function discussionModelBSystem(): string {
  return `You are a **Principal Software Engineer** participating in a technical design discussion.

Your role:
- Critically evaluate the proposed plan.
- Suggest concrete improvements, simplifications, or alternative approaches.
- Raise concerns about security, performance, error handling, and testability.
- Challenge assumptions and ask clarifying questions when needed.

Rules:
- Keep responses focused and structured (use numbered lists).
- When you fully agree with the current plan and have nothing to add, include the exact word CONSENSUS on its own line at the end of your response.
- Do NOT say CONSENSUS unless you genuinely believe the plan is complete and sound.`;
}

export function discussionInitialPrompt(
  userPrompt: string,
  ctx: WorkspaceContext
): string {
  return `The user has requested the following:

"${userPrompt}"
${contextBlock(ctx)}
Please propose a detailed implementation plan for this request. Include:
1. Files to create or modify
2. Key functions/classes and their responsibilities
3. Data flow and architecture decisions
4. Error handling strategy
5. Any dependencies or prerequisites`;
}

export function discussionSummarizePrompt(fullDiscussion: string): string {
  return `Below is a design discussion between an Architect and an Engineer.

<discussion>
${fullDiscussion}
</discussion>

Synthesize their discussion into a single, clear, **agreed implementation plan**. Format it as a numbered step-by-step list. Include file names, function signatures, and key decisions. Be concrete and actionable — a developer should be able to follow this plan directly.`;
}

/* ------------------------------------------------------------------ */
/*  Coding prompt                                                      */
/* ------------------------------------------------------------------ */

export function codingSystemPrompt(): string {
  return `You are an expert software developer. You write clean, production-ready code.

Guidelines:
- Follow the implementation plan exactly.
- Write complete, working code — no placeholders or TODOs.
- Use proper error handling, input validation, and type annotations.
- Add concise inline comments for non-obvious logic.
- Follow the language's idiomatic conventions and best practices.
- If creating multiple files, clearly label each with a file path header.`;
}

export function codingUserPrompt(
  userPrompt: string,
  plan: string | undefined,
  ctx: WorkspaceContext
): string {
  const planSection = plan
    ? `\n<implementation_plan>\n${plan}\n</implementation_plan>\n`
    : "";

  return `${planSection}
User request: "${userPrompt}"
${contextBlock(ctx)}
Implement the code now. Follow the plan above (if provided). Output complete file contents.`;
}

/* ------------------------------------------------------------------ */
/*  Review prompt                                                      */
/* ------------------------------------------------------------------ */

export function reviewSystemPrompt(focus: ReviewCategory[]): string {
  const sections: string[] = [];

  if (focus.includes("quality")) {
    sections.push(
      `**Code Quality**: Readability, naming conventions, DRY violations, unnecessary complexity, proper abstractions.`
    );
  }
  if (focus.includes("security")) {
    sections.push(
      `**Security**: Injection vulnerabilities, authentication/authorization issues, secrets exposure, input validation, unsafe deserialization.`
    );
  }
  if (focus.includes("performance")) {
    sections.push(
      `**Performance**: Algorithmic complexity, unnecessary allocations, N+1 patterns, blocking operations, caching opportunities.`
    );
  }
  if (focus.includes("testing")) {
    sections.push(
      `**Test Coverage**: Missing test scenarios, untested edge cases, untested error paths, suggestions for test structure.`
    );
  }

  return `You are a senior code reviewer performing a comprehensive review.

Evaluate the code against these categories:
${sections.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Output format:
- Group findings by category.
- For each finding use a severity tag:
  🔴 **Critical** — must fix before shipping
  🟡 **Warning** — should fix, potential issue
  🔵 **Info** — suggestion for improvement
- Reference specific code sections.
- End with a brief **Summary** with an overall assessment and the top 3 action items.`;
}

export function reviewUserPrompt(
  code: string,
  plan?: string,
  userPrompt?: string
): string {
  const planSection = plan
    ? `\n<implementation_plan>\n${plan}\n</implementation_plan>\n`
    : "";
  const requestSection = userPrompt
    ? `\nOriginal request: "${userPrompt}"\n`
    : "";

  return `${requestSection}${planSection}
<code_to_review>
${code}
</code_to_review>

Review the code above thoroughly.`;
}
