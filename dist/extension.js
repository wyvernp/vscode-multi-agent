"use strict";var ne=Object.create;var b=Object.defineProperty;var ie=Object.getOwnPropertyDescriptor;var oe=Object.getOwnPropertyNames;var se=Object.getPrototypeOf,te=Object.prototype.hasOwnProperty;var ae=(e,n)=>{for(var i in n)b(e,i,{get:n[i],enumerable:!0})},I=(e,n,i,o)=>{if(n&&typeof n=="object"||typeof n=="function")for(let s of oe(n))!te.call(e,s)&&s!==i&&b(e,s,{get:()=>n[s],enumerable:!(o=ie(n,s))||o.enumerable});return e};var C=(e,n,i)=>(i=e!=null?ne(se(e)):{},I(n||!e||!e.__esModule?b(i,"default",{value:e,enumerable:!0}):i,e)),re=e=>I(b({},"__esModule",{value:!0}),e);var fe={};ae(fe,{activate:()=>ge,deactivate:()=>me});module.exports=re(fe);var l=C(require("vscode"));var g=C(require("vscode"));var $=C(require("vscode"));function U(){let e=$.workspace.getConfiguration("pipeline");return{discussionModelA:e.get("discussionModelA","gpt-4o"),discussionModelB:e.get("discussionModelB","claude-3.5-sonnet"),codingModel:e.get("codingModel","gpt-4o"),reviewModel:e.get("reviewModel","o1"),discussionRounds:e.get("discussionRounds",4),autoReview:e.get("autoReview",!0),reviewFocus:e.get("reviewFocus",["quality","security","performance","testing"])}}async function w(e,n){try{let i=await $.lm.selectChatModels({vendor:"copilot",family:e});if(i.length>0)return i[0]}catch{}return n}async function B(){try{let e=await $.lm.selectChatModels({vendor:"copilot"}),n=new Set,i=[];for(let o of e)n.has(o.family)||(n.add(o.family),i.push({family:o.family,id:o.id,name:o.name,vendor:o.vendor,version:o.version,maxInputTokens:o.maxInputTokens}));return i.sort((o,s)=>o.family.localeCompare(s.family)),i}catch{return[]}}async function f(e,n,i,o){let s=await e.sendRequest(n,{},i),t="";for await(let r of s.text)t+=r,o&&o.markdown(r);return t}function T(e){let n=[];if(e.workspaceFolders.length&&n.push(`Workspace folders: ${e.workspaceFolders.join(", ")}`),e.activeFileUri&&n.push(`Active file: ${e.activeFileUri.fsPath} (${e.activeFileLanguage??"unknown"})`),e.selection)n.push(`Selected text:
\`\`\`
${e.selection}
\`\`\``);else if(e.activeFileContent){let o=e.activeFileContent.length>12e3?e.activeFileContent.slice(0,12e3)+`
... (truncated)`:e.activeFileContent;n.push(`Active file content:
\`\`\`
${o}
\`\`\``)}for(let i of e.fileReferences){let s=i.content.length>8e3?i.content.slice(0,8e3)+`
... (truncated)`:i.content;n.push(`Referenced file (${i.uri.fsPath}):
\`\`\`
${s}
\`\`\``)}return n.length?`
<workspace_context>
${n.join(`

`)}
</workspace_context>
`:""}function O(){return`You are a **Senior Software Architect** participating in a technical design discussion.

Your role:
- Propose or refine an implementation plan.
- Consider architecture, design patterns, scalability, and maintainability.
- Identify risks, edge cases, and alternative approaches.
- Be specific: list files to create/modify, key functions, data structures.

Rules:
- Keep responses focused and structured (use numbered lists).
- When you fully agree with the current plan and have nothing to add, include the exact word CONSENSUS on its own line at the end of your response.
- Do NOT say CONSENSUS unless you genuinely believe the plan is complete and sound.`}function q(){return`You are a **Principal Software Engineer** participating in a technical design discussion.

Your role:
- Critically evaluate the proposed plan.
- Suggest concrete improvements, simplifications, or alternative approaches.
- Raise concerns about security, performance, error handling, and testability.
- Challenge assumptions and ask clarifying questions when needed.

Rules:
- Keep responses focused and structured (use numbered lists).
- When you fully agree with the current plan and have nothing to add, include the exact word CONSENSUS on its own line at the end of your response.
- Do NOT say CONSENSUS unless you genuinely believe the plan is complete and sound.`}function N(e,n){return`The user has requested the following:

"${e}"
${T(n)}
Please propose a detailed implementation plan for this request. Include:
1. Files to create or modify
2. Key functions/classes and their responsibilities
3. Data flow and architecture decisions
4. Error handling strategy
5. Any dependencies or prerequisites`}function W(e){return`Below is a design discussion between an Architect and an Engineer.

<discussion>
${e}
</discussion>

Synthesize their discussion into a single, clear, **agreed implementation plan**. Format it as a numbered step-by-step list. Include file names, function signatures, and key decisions. Be concrete and actionable \u2014 a developer should be able to follow this plan directly.`}function _(){return`You are an expert software developer. You write clean, production-ready code.

Guidelines:
- Follow the implementation plan exactly.
- Write complete, working code \u2014 no placeholders or TODOs.
- Use proper error handling, input validation, and type annotations.
- Add concise inline comments for non-obvious logic.
- Follow the language's idiomatic conventions and best practices.
- If creating multiple files, clearly label each with a file path header.`}function H(e,n,i){return`${n?`
<implementation_plan>
${n}
</implementation_plan>
`:""}
User request: "${e}"
${T(i)}
Implement the code now. Follow the plan above (if provided). Output complete file contents.`}function Q(e){let n=[];return e.includes("quality")&&n.push("**Code Quality**: Readability, naming conventions, DRY violations, unnecessary complexity, proper abstractions."),e.includes("security")&&n.push("**Security**: Injection vulnerabilities, authentication/authorization issues, secrets exposure, input validation, unsafe deserialization."),e.includes("performance")&&n.push("**Performance**: Algorithmic complexity, unnecessary allocations, N+1 patterns, blocking operations, caching opportunities."),e.includes("testing")&&n.push("**Test Coverage**: Missing test scenarios, untested edge cases, untested error paths, suggestions for test structure."),`You are a senior code reviewer performing a comprehensive review.

Evaluate the code against these categories:
${n.map((i,o)=>`${o+1}. ${i}`).join(`
`)}

Output format:
- Group findings by category.
- For each finding use a severity tag:
  \u{1F534} **Critical** \u2014 must fix before shipping
  \u{1F7E1} **Warning** \u2014 should fix, potential issue
  \u{1F535} **Info** \u2014 suggestion for improvement
- Reference specific code sections.
- End with a brief **Summary** with an overall assessment and the top 3 action items.`}function Y(e,n,i){let o=n?`
<implementation_plan>
${n}
</implementation_plan>
`:"";return`${i?`
Original request: "${i}"
`:""}${o}
<code_to_review>
${e}
</code_to_review>

Review the code above thoroughly.`}var ce=/\bCONSENSUS\b/;function j(e){return ce.test(e)}async function x(e,n,i,o,s,t){let r=await w(i.discussionModelA,o),c=await w(i.discussionModelB,o);s.progress(`Discussion: Architect (${r.family}) \u2194 Engineer (${c.family}) \u2014 up to ${i.discussionRounds} rounds`);let d=[g.LanguageModelChatMessage.User(O())],a=[g.LanguageModelChatMessage.User(q())];d.push(g.LanguageModelChatMessage.User(N(e,n)));let u=[],S="";s.markdown(`

<details>
<summary>\u{1F4AC} <b>Model Discussion</b> (click to expand)</summary>

`);for(let p=1;p<=i.discussionRounds&&!t.isCancellationRequested;p++){s.progress(`Round ${p}/${i.discussionRounds} \u2014 Architect thinking\u2026`),s.markdown(`
**Round ${p} \u2014 Architect (${r.family}):**

`);let y=await f(r,d,t,s);if(S+=`### Round ${p} \u2014 Architect (${r.family})
${y}

`,a.push(g.LanguageModelChatMessage.User(`The Architect proposed:

${y}

Please critique, improve, or agree.`)),t.isCancellationRequested)break;s.progress(`Round ${p}/${i.discussionRounds} \u2014 Engineer thinking\u2026`),s.markdown(`

**Round ${p} \u2014 Engineer (${c.family}):**

`);let k=await f(c,a,t,s);S+=`### Round ${p} \u2014 Engineer (${c.family})
${k}

`,d.push(g.LanguageModelChatMessage.Assistant(y)),d.push(g.LanguageModelChatMessage.User(`The Engineer responded:

${k}

Refine the plan or agree.`)),a.push(g.LanguageModelChatMessage.Assistant(k));let E=j(y)&&j(k);if(u.push({round:p,modelAResponse:y,modelBResponse:k,consensusReached:E}),E){s.markdown(`

\u2705 *Consensus reached in round ${p}.*
`);break}}s.markdown(`
</details>

`),s.progress("Summarising the agreed plan\u2026");let J=r,X=[g.LanguageModelChatMessage.User(W(S))];s.markdown(`## \u{1F4CB} Agreed Implementation Plan

`);let Z=await f(J,X,t,s),ee=u.some(p=>p.consensusReached);return{rounds:u,agreedPlan:Z,totalRounds:u.length,earlyConsensus:ee}}var A=C(require("vscode"));async function F(e,n,i,o,s,t,r){let c=await w(o.codingModel,s);t.progress(`Coding agent (${c.family}) is generating code\u2026`),t.markdown(`

---

## \u{1F6E0}\uFE0F Implementation

`);let d=[A.LanguageModelChatMessage.User(_()),A.LanguageModelChatMessage.User(H(e,n,i))];return{code:await f(c,d,r,t),modelFamily:c.family}}var D=C(require("vscode"));async function P(e,n,i,o,s,t,r){let c=await w(n.reviewModel,i);o.progress(`Review agent (${c.family}) is analysing the code\u2026`),o.markdown(`

---

## \u{1F50D} Code Review

`);let d=[D.LanguageModelChatMessage.User(Q(n.reviewFocus)),D.LanguageModelChatMessage.User(Y(e,t,r))];return{review:await f(c,d,s,o),modelFamily:c.family}}var v=C(require("vscode"));var m={};function h(e){m={...m,...e}}function z(){m={}}function M(){let e=U();return{...e,discussionModelA:m.discussionModelA??e.discussionModelA,discussionModelB:m.discussionModelB??e.discussionModelB,codingModel:m.codingModel??e.codingModel,reviewModel:m.reviewModel??e.reviewModel,discussionRounds:m.discussionRounds??e.discussionRounds,skipDiscussion:m.skipDiscussion??!1}}function de(e){let n=e.family.toLowerCase();return n.includes("claude")?"$(sparkle)":n.includes("gemini")?"$(flame)":n.includes("o1")||n.includes("o3")||n.includes("o4")?"$(lightbulb)":n.includes("mini")?"$(zap)":"$(hubot)"}async function R(e){let n=await B();return n.length===0?[{label:`$(hubot) ${e}`,family:e,description:"(no models discovered \u2014 using current)"}]:n.map(i=>{let o=i.family===e;return{label:`${de(i)} ${i.name||i.family}`,family:i.family,description:o?`${i.family}  \u2190 current`:i.family,detail:`${i.vendor} \xB7 ${Math.round(i.maxInputTokens/1e3)}k context`}})}async function L(){let e=M(),n=[{label:"$(comment) Enable Discussion",description:"Architect + Engineer debate before coding",skip:!1},{label:"$(debug-step-over) Skip Discussion",description:"Go straight to coding",skip:!0}],i=await v.window.showQuickPick(n,{title:"Pipeline Setup (1/5) \u2014 Discussion Phase",placeHolder:e.skipDiscussion?"Currently: skipped":"Currently: enabled"});if(!i)return!1;h({skipDiscussion:i.skip});let o=!i.skip,s=o?5:3,t=1;if(o){t++;let d=await v.window.showQuickPick(R(e.discussionModelA),{title:`Pipeline Setup (${t}/${s}) \u2014 Architect Model`,placeHolder:`Current: ${e.discussionModelA}`});if(!d)return!1;h({discussionModelA:d.family}),t++;let a=await v.window.showQuickPick(R(e.discussionModelB),{title:`Pipeline Setup (${t}/${s}) \u2014 Engineer Model`,placeHolder:`Current: ${e.discussionModelB}`});if(!a)return!1;h({discussionModelB:a.family})}t++;let r=await v.window.showQuickPick(R(e.codingModel),{title:`Pipeline Setup (${t}/${s}) \u2014 Coding Model`,placeHolder:`Current: ${e.codingModel}`});if(!r)return!1;h({codingModel:r.family}),t++;let c=await v.window.showQuickPick(R(e.reviewModel),{title:`Pipeline Setup (${t}/${s}) \u2014 Review Model`,placeHolder:`Current: ${e.reviewModel}`});return c?(h({reviewModel:c.family}),!0):!1}async function K(e){let n=M(),i={architect:n.discussionModelA,engineer:n.discussionModelB,coding:n.codingModel,review:n.reviewModel},o={architect:"discussionModelA",engineer:"discussionModelB",coding:"codingModel",review:"reviewModel"},s=await v.window.showQuickPick(R(i[e]),{title:`Select model for ${e}`,placeHolder:`Current: ${i[e]}`});s&&(h({[o[e]]:s.family}),v.window.showInformationMessage(`Pipeline: ${e} model \u2192 ${s.family}`))}function G(){let e=M(),n=[];return n.push(`## \u2699\uFE0F Pipeline Configuration
`),n.push("| Stage | Model | Status |"),n.push("|:------|:------|:-------|"),e.skipDiscussion?n.push("| \u{1F4AC} Discussion | \u2014 | \u23ED\uFE0F Skipped |"):(n.push(`| \u{1F4AC} Architect | \`${e.discussionModelA}\` | \u2705 |`),n.push(`| \u{1F4AC} Engineer  | \`${e.discussionModelB}\` | \u2705 |`),n.push(`| \u{1F4AC} Rounds    | ${e.discussionRounds} | \u2014 |`)),n.push(`| \u{1F6E0}\uFE0F Coding    | \`${e.codingModel}\` | \u2705 |`),n.push(`| \u{1F50D} Review    | \`${e.reviewModel}\` | ${e.autoReview?"\u2705 Auto":"\u23ED\uFE0F Manual"} |`),n.join(`
`)}function V(e){let n=M(),i=[];switch(e){case"plan":i.push(`\u{1F4AC} \`${n.discussionModelA}\` \u2194 \`${n.discussionModelB}\``);break;case"review":i.push(`\u{1F50D} \`${n.reviewModel}\``);break;case"code":i.push(`\u{1F6E0}\uFE0F \`${n.codingModel}\``),n.autoReview&&i.push(`\u{1F50D} \`${n.reviewModel}\``);break;default:n.skipDiscussion||i.push(`\u{1F4AC} \`${n.discussionModelA}\` \u2194 \`${n.discussionModelB}\``),i.push(`\u{1F6E0}\uFE0F \`${n.codingModel}\``),n.autoReview&&i.push(`\u{1F50D} \`${n.reviewModel}\``);break}return`> **Pipeline:** ${i.join(" \u2192 ")}

`}async function le(e){let n=l.window.activeTextEditor,i={fileReferences:[],workspaceFolders:l.workspace.workspaceFolders?.map(o=>o.name)??[]};if(n){i.activeFileUri=n.document.uri,i.activeFileLanguage=n.document.languageId,i.activeFileContent=n.document.getText();let o=n.selection;o.isEmpty||(i.selection=n.document.getText(o))}if(e.references){for(let o of e.references)if(o.value&&typeof o.value=="object"&&"uri"in o.value){let s=o.value.uri;try{let t=await l.workspace.fs.readFile(s);i.fileReferences.push({uri:s,content:Buffer.from(t).toString("utf-8")})}catch{}}}return i}var ue=async(e,n,i,o)=>{let s=M(),t=await le(e),r=e.prompt,c=e.model,d=e.command??"",a={command:d};try{if(d==="setup"){let u=await L();return i.markdown(G()),i.markdown(`

`),i.markdown(u?`*Configuration updated.* Your next pipeline run will use these settings.

`:`*Setup cancelled.* Configuration unchanged.

`),i.button({command:"pipeline.setup",title:"$(gear) Reconfigure"}),i.button({command:"pipeline.resetConfig",title:"$(refresh) Reset to Defaults"}),{metadata:a}}if(i.markdown(V(d)),d==="review"){let u=t.selection||t.activeFileContent||r;return u?(a.review=await P(u,s,c,i,o,void 0,r),i.button({command:"pipeline.setup",title:"$(gear) Configure Pipeline"}),{metadata:a}):(i.markdown("Please open a file or select code in the editor before using `/review`."),{metadata:a})}return d==="plan"?(a.discussion=await x(r,t,s,c,i,o),i.button({command:"pipeline.setup",title:"$(gear) Configure Pipeline"}),{metadata:a}):d==="code"?(a.coding=await F(r,void 0,t,s,c,i,o),s.autoReview&&!o.isCancellationRequested&&(a.review=await P(a.coding.code,s,c,i,o,void 0,r)),i.button({command:"pipeline.setup",title:"$(gear) Configure Pipeline"}),{metadata:a}):!s.skipDiscussion&&(a.discussion=await x(r,t,s,c,i,o),o.isCancellationRequested)?{metadata:a}:(a.coding=await F(r,a.discussion?.agreedPlan,t,s,c,i,o),s.autoReview&&!o.isCancellationRequested&&a.coding&&(a.review=await P(a.coding.code,s,c,i,o,a.discussion?.agreedPlan,r)),i.button({command:"pipeline.setup",title:"$(gear) Configure Pipeline"}),{metadata:a})}catch(u){return u instanceof l.LanguageModelError?i.markdown(`

\u26A0\uFE0F **Model error**: ${u.message}

Try selecting a different model in Settings \u2192 Pipeline.`):i.markdown(`

\u26A0\uFE0F **Unexpected error**: ${u.message??String(u)}`),{metadata:a,errorDetails:{message:u.message??String(u)}}}},pe={provideFollowups(e,n,i){let o=e.metadata;if(!o)return[];let s=[];return o.command==="plan"&&o.discussion&&s.push({prompt:"Now implement the plan from the discussion above",label:"\u25B6\uFE0F Start Coding",command:"code"}),o.review&&o.coding&&s.push({prompt:"Apply the fixes suggested in the review above to the implementation",label:"\u{1F527} Apply Fixes",command:"code"}),o.coding&&s.push({prompt:"Review the implementation above again",label:"\u{1F50D} Review Again",command:"review"}),o.discussion&&s.push({prompt:"Re-discuss the approach with different perspectives",label:"\u{1F4AC} Re-Discuss",command:"plan"}),s}};function ge(e){let n=l.chat.createChatParticipant("multi-agent.pipeline",ue);n.iconPath=new l.ThemeIcon("rocket"),n.followupProvider=pe,e.subscriptions.push(n,l.commands.registerCommand("pipeline.setup",()=>L()),l.commands.registerCommand("pipeline.toggleDiscussion",()=>{let i=M().skipDiscussion;h({skipDiscussion:!i}),l.window.showInformationMessage(`Pipeline: Discussion ${i?"enabled":"disabled"} for next run`)}),l.commands.registerCommand("pipeline.resetConfig",()=>{z(),l.window.showInformationMessage("Pipeline: Configuration reset to VS Code settings")}),l.commands.registerCommand("pipeline.selectModel",i=>K(i)))}function me(){}0&&(module.exports={activate,deactivate});
