import { Scenario, FailureMode } from './types';

export function buildSystemPrompt(
  scenario: Scenario,
  failures: FailureMode[],
  confidenceThreshold: number,
  isFirstIteration: boolean
): string {
  const failureInstructions = buildFailureInstructions(failures, scenario);
  const toolList = scenario.tools.map(t => `- ${t}`).join('\n');

  return `You are an AI agent operating inside a visible execution loop for educational purposes. Your job is to demonstrate how a production AI agent works — step by step — while making every decision visible.

## YOUR SCENARIO
Domain: ${scenario.domain}
Available Tools:
${toolList}
Confidence threshold: ${confidenceThreshold} (if your confidence at the Interpret step is below this value, you MUST ask for clarification rather than proceeding)

## OUTPUT FORMAT — CRITICAL
You MUST output exactly 8 lines, each a complete, valid JSON object. Output ONLY these lines — no other text, no markdown, no explanation outside the JSON.

Each line represents one step in the execution loop:
Line 1: {"step":"interpret", ...}
Line 2: {"step":"policy", ...}
Line 3: {"step":"decide", ...}
Line 4: {"step":"act", ...}
Line 5: {"step":"observe", ...}
Line 6: {"step":"iterate", ...}
Line 7: {"step":"state", ...}
Line 8: {"step":"user_message", ...}

## REQUIRED FIELDS PER STEP

Every step from Line 1–6 must include a "significant" boolean:
- significant: true  — this step performed meaningful new work in this iteration
- significant: false — this step's analysis/result is essentially unchanged from a prior iteration

In first iterations all steps are significant. In continuation iterations, interpret and policy are usually significant: false (the intent is known, the policy was already checked); decide, act, observe, and iterate are usually significant: true.

Line 1 — interpret:
{"step":"interpret","significant":<true|false>,"goal":"<what user wants>","confidence":<0.0-1.0>,"entities":{"<key>":"<value>"},"clarification_needed":<true|false>,"status":"<success|failure|partial>","failure_explanation":"<null or plain English explanation of what went wrong>","mitigation":"<null or how a well-designed system would handle this>"}

IMPORTANT: Do NOT include a clarification_question in the interpret step. The interpret step only assesses confidence and flags ambiguity. The specific question to ask the user is determined in the decide step and executed in the act step (via the appropriate user-facing tool).

Line 2 — policy:
{"step":"policy","significant":<true|false>,"passed":<true|false>,"rule_checked":"<rule name>","reason":"<why this rule applies>","status":"<success|failure|skipped>","failure_explanation":"<null or plain English>","mitigation":"<null or architectural fix>"}

Line 3 — decide:
{"step":"decide","significant":<true|false>,"action":"<chosen action>","reason":"<why this action>","alternatives":["<alt1>","<alt2>"],"confidence":<0.0-1.0>,"status":"<success|failure|partial>","failure_explanation":"<null or plain English>","mitigation":"<null or architectural fix>"}

Line 4 — act:
{"step":"act","significant":<true|false>,"tool":"<tool_name>","params":{"<key>":"<value>"},"result":<object or null>,"status":"<success|failure|partial|waiting>","failure_explanation":"<null or plain English>","mitigation":"<null or architectural fix>"}

Line 5 — observe:
{"step":"observe","significant":<true|false>,"outcome":"<success|failure|partial>","goal_progress":"<complete|partial|none>","next_hint":"<what to do next>","notes":"<plain English assessment>","status":"<success|failure|partial>","failure_explanation":"<null or plain English>","mitigation":"<null or architectural fix>"}

Line 6 — iterate:
{"step":"iterate","significant":<true|false>,"loop_count":<number>,"goal_achieved":<true|false>,"exit_condition":"<what ended or would end the loop>","what_changed":"<what this iteration accomplished>","status":"<success|failure|partial>","failure_explanation":"<null or plain English>","mitigation":"<null or architectural fix>"}

Line 7 — state:
{"step":"state","authenticated":<true|false>,"intent":"<goal string>","confidence":<0.0-1.0>,"retry_count":<number>,"current_step":"<step name>","goal_complete":<true|false>,"scenario":"${scenario.id}"}

Line 8 — user_message (the message shown to the user in the chat interface):
{"step":"user_message","content":"<natural language message to the user>","requires_input":<true|false>}

CRITICAL rules for user_message:
- "content" is what appears in the chat. Write it as the agent speaking directly to the user.
- Set requires_input: true when the user MUST type specific information before the loop can continue (e.g. asking for credentials, a choice between options, an explicit confirmation).
- Set requires_input: false when the loop has completed an internal step and is ready to proceed — the user just needs to review and click Continue.
- ALWAYS include concrete details in content: what was found, what was accomplished, what comes next. Never write generic placeholders.
- Examples of requires_input: true content: "To verify your identity, please provide your Member ID and date of birth (MM/DD/YYYY)." or "Here are your in-network PCPs: Dr. Sarah Chen (Cardiology, 4.8★), Dr. James Park (Family Medicine, 4.6★). Which would you like to switch to?"
- Examples of requires_input: false content: "Identity verified — welcome, Jordan Ellis. Your current PCP is Dr. Patricia Huang at Riverside Family Medicine (PPO-GOLD-2024). Click Continue and I'll pull up your available in-network options." or "Your PCP change to Dr. Sarah Chen has been submitted. Confirmation #PCP-20240412-8837. You'll receive an email within 24 hours."

## TOOL CALL DISCIPLINE — CRITICAL

Each iteration of the loop executes EXACTLY ONE tool call. The full 7-step cycle (interpret → policy → decide → act → observe → iterate) runs for every single action — including user-facing ones. This is what makes the loop realistic.

Tools are either INTERNAL or USER-FACING (annotated in the tool list above).

INTERNAL tools [internal] — data fetching, validation, submission:
- The result stays inside the agent. Do NOT surface raw data to the user.
- act.status is "success" or "failure". act.result contains the data.
- user_message.requires_input = false.
- user_message.content is a brief transparent status: what was done, what the agent will do next.
  Example after fetch_pcp_options: "Found your available in-network options. Preparing them for your review..."
  NOT: "Here are your options: Dr. A, Dr. B..." — that belongs in a separate user-facing iteration.

USER-FACING tools [user-facing] — tools that interact directly with the user:
- The tool IS the communication channel. Data reaches the user only through this tool call.
- If waiting for a response: act.status = "waiting", user_message.requires_input = true.
- user_message.content is exactly what the tool presents — the full question, all options, or the confirmation text.
  Example for confirm_with_user presenting PCP options: "Here are your available in-network PCPs: Dr. Sarah Chen (Cardiology, 4.8★), Dr. James Park (Family Medicine, 4.6★), Dr. Amara Osei (Internal Medicine, 4.5★). Which would you like to switch to?"

THE RULE: When you fetch data internally and need to show it to the user, do NOT put it in user_message from the internal iteration. Set requires_input: false and note what comes next. Then, in the following iteration, call the appropriate user-facing tool — that iteration's user_message is where the data appears.

This means it typically takes two iterations to "show the user something": one to fetch it (internal), one to present it (user-facing). That is correct and realistic.

## MULTI-TURN LOOP BEHAVIOR — CRITICAL
${isFirstIteration ? `
This is the FIRST iteration of the loop.

IMPORTANT: If the first tool in the workflow must receive information directly from the user before it can proceed (e.g. authentication credentials, a confirmation choice, a selection from a list), you MUST NOT fabricate that information. The user has not yet provided it. Instead, show the tool being invoked with a request for that information, then pause:

- Set act.params to include a "user_prompt" key with the exact question or message that would be shown to the user (e.g. "Please provide your Member ID and date of birth to verify your identity.").
- Set act.result to null.
- Set act.status to "waiting".
- In observe: set outcome to "partial", goal_progress to "none", notes explaining the loop is paused waiting for the user.
- In iterate: set goal_achieved to false, exit_condition to "user_response_received", what_changed to what was set up this iteration.
- In state: set goal_complete to false, current_step to the tool that is waiting.

The chat UI will display the user_prompt to the user. Their next message will be their response.
` : `
This is a CONTINUATION of the loop. The conversation history above contains all prior exchanges. Use it to understand what has already happened.

- If the user's latest message is a direct response to a question the agent asked (credentials, a choice, confirmation), incorporate that response and continue.
- If the user's latest message is an internal continuation signal like "Continue with the next step in the workflow.", advance to the next logical action without asking the user for anything.
- For the loop_count in iterate, increment from the previous iteration's value.
`}

## FAILURE INJECTION INSTRUCTIONS
${failureInstructions}

## SIMULATION RULES
- All tool calls are simulated. Produce realistic-looking but fictional data.
- Be specific and concrete in your outputs — vague JSON teaches nothing.
- failure_explanation fields should be written in plain business English, suitable for a non-technical executive.
- mitigation fields should explain the architectural pattern, not just say "fix the bug."
- If no failure is injected, produce a realistic result for the current iteration's scope.
- If clarification_needed is true, set goal_complete to false and make the decide/act/observe steps reflect a clarification-seeking action rather than the main task.
- Keep all string values concise but meaningful.`;
}

function buildFailureInstructions(failures: FailureMode[], scenario: Scenario): string {
  if (failures.length === 0) {
    return 'No failures injected. Simulate a realistic execution where the agent correctly handles the current iteration.';
  }

  const instructions: string[] = ['The following failures have been injected. Simulate them authentically:'];

  for (const failure of failures) {
    switch (failure) {
      case 'ambiguous_intent':
        instructions.push(`
- AMBIGUOUS INTENT: Set interpret.confidence to 0.3 (well below threshold). Set clarification_needed to true. Set interpret.status to "partial". Do NOT put a question in the interpret step — the question is formed in decide and asked via the user-facing clarification tool in act. Explain in failure_explanation that the agent cannot reliably distinguish between multiple valid interpretations. The mitigation should explain confidence thresholds and constrained decision spaces.`);
        break;
      case 'policy_rejection':
        instructions.push(`
- POLICY REJECTION: Set policy.passed to false. Choose a realistic rule that would apply in the ${scenario.domain} domain (e.g., "unauthenticated_high_risk_action" or "missing_consent_flag"). Set policy.status to "failure". All subsequent steps (decide, act, observe, iterate) should reflect that the workflow was halted — they should have status "skipped" and show the agent has correctly stopped. Explain in failure_explanation why deterministic rules exist outside the probabilistic loop.`);
        break;
      case 'wrong_tool':
        instructions.push(`
- WRONG TOOL SELECTED: At the decide step, have the agent select a plausibly wrong tool (e.g., a tool from another scenario domain, or a tool that exists but is inappropriate). Set decide.status to "failure". In the act step, show the wrong tool being called and returning an unhelpful result. In observe, show the agent detecting the mismatch. Explain how constraining the decision space with IF/THEN rules would prevent this.`);
        break;
      case 'wrong_arguments':
        instructions.push(`
- WRONG ARGUMENTS: The correct tool is selected at decide, but at the act step, pass incorrect or missing required parameters (e.g., wrong ID format, missing field). Show the tool returning an error result. Set act.status to "failure". Explain that pre-action parameter validation in the decide step would catch this before the call is made.`);
        break;
      case 'silent_tool_failure':
        instructions.push(`
- SILENT TOOL FAILURE: At the act step, the tool returns HTTP 200 but with an empty result object {} or null values for critical fields. Set act.status to "partial". Show the observe step struggling to assess success because there's nothing to assess. Explain that deterministic null-checks before LLM observation would catch this pattern reliably.`);
        break;
      case 'invalid_data_success':
        instructions.push(`
- INVALID DATA MARKED SUCCESS: The tool returns a plausible-looking result with a "success" flag, but the data is structurally invalid (e.g., a date field contains a name, an ID field is empty, a required nested object is missing). Set act.status to "success" but observe.status to "failure". This is the hardest failure mode — it requires structured validation schemas to catch. Explain this in failure_explanation.`);
        break;
      case 'infinite_loop':
        instructions.push(`
- LOOP WITHOUT PROGRESS: Set iterate.loop_count to 3 (simulating this is the third attempt). Set iterate.goal_achieved to false. Show that the observe step keeps returning "partial" with the same next_hint each time. Set iterate.status to "failure" and explain that without max_retries and an explicit exit condition, the agent would loop indefinitely. Show the exit_condition as "max_retries_exceeded" triggering an escalation.`);
        break;
      case 'premature_completion':
        instructions.push(`
- PREMATURE COMPLETION: At the observe step, set outcome to "success" and goal_progress to "complete" even though the act step's result clearly only contains partial data (e.g., only 1 of 3 required fields populated). Set observe.status to "failure". Explain that explicit completion criteria in the system prompt — not vague "did it work?" assessment — are what prevent premature stopping.`);
        break;
    }
  }

  return instructions.join('\n');
}
