import { Scenario, FailureModeConfig } from './types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'healthcare',
    label: 'A — Healthcare: Change PCP',
    domain: 'Regulated Healthcare',
    description: 'A patient requests a change to their primary care physician through a regulated healthcare workflow.',
    defaultMessage: 'I need to change my primary care physician to Dr. Sarah Chen.',
    tools: [
      'authenticate_user [user-facing: prompts user for Member ID and date of birth; on second call validates the credentials they provided]',
      'fetch_pcp_options [internal: queries plan database for in-network PCPs available to this member]',
      'confirm_with_user [user-facing: presents a list of options or a confirmation prompt to the user and waits for their response]',
      'submit_pcp_change [internal: submits the confirmed PCP change to the backend system]',
    ],
    teachingMoment: 'The agent pauses before an irreversible action and requires explicit human confirmation — a critical pattern in regulated workflows.',
  },
  {
    id: 'claims',
    label: 'B — Insurance: Check Claim Status',
    domain: 'Insurance Customer Support',
    description: 'A policyholder wants to check the status of a recent insurance claim.',
    defaultMessage: 'Can you tell me the status of my recent claim? I filed it about two weeks ago.',
    tools: [
      'authenticate_user [user-facing: prompts user for policy number and date of birth]',
      'query_claims_database [internal: searches for claims associated with this policy]',
      'fetch_claim_details [internal: retrieves full status and detail for a specific claim ID]',
      'present_claim_summary [user-facing: formats and displays the claim status to the member]',
    ],
    teachingMoment: 'The Observe step receives partial data and must decide whether the goal was actually achieved — the most common source of production bugs.',
  },
  {
    id: 'ambiguous',
    label: 'C — General: Ambiguous Request',
    domain: 'General Purpose Agent',
    description: 'A user submits a deliberately vague request, testing how the agent handles low-confidence interpretation.',
    defaultMessage: 'I need help with my plan.',
    tools: [
      'clarify_intent [user-facing: asks the user a targeted clarifying question to resolve ambiguity]',
      'fetch_account_details [internal: retrieves account summary to inform routing decision]',
      'route_to_specialist [internal: escalates to the appropriate specialist queue based on resolved intent]',
    ],
    teachingMoment: 'When confidence falls below the threshold, the agent chooses to clarify rather than act — a real design decision with real tradeoffs.',
  },
  {
    id: 'helpdesk',
    label: 'D — IT Helpdesk: Password Reset',
    domain: 'Enterprise IT',
    description: 'An employee requests a password reset through an internal IT helpdesk agent.',
    defaultMessage: 'I forgot my password and need it reset immediately.',
    tools: [
      'authenticate_user [user-facing: collects employee ID to look up the account]',
      'verify_identity [user-facing: asks a security challenge question the employee must answer]',
      'submit_reset_ticket [internal: creates the password reset ticket in the ITSM system]',
      'escalate_to_human [internal: routes ticket to a live agent when automated reset is not possible]',
    ],
    teachingMoment: 'The policy layer fires before any LLM reasoning occurs — a deterministic guardrail that cannot be bypassed by clever prompting.',
  },
];

export const FAILURE_MODES: FailureModeConfig[] = [
  {
    id: 'ambiguous_intent',
    label: 'Ambiguous Intent',
    description: 'Forces low confidence at the Interpret step, triggering the clarification path.',
    affectedStep: 'Interpret',
  },
  {
    id: 'policy_rejection',
    label: 'Policy Rejection',
    description: 'Forces the Policy layer to flag the request as out-of-scope or risky.',
    affectedStep: 'Policy',
  },
  {
    id: 'wrong_tool',
    label: 'Wrong Tool Selected',
    description: 'Agent selects an incorrect tool at the Decide step; Observe catches the mismatch.',
    affectedStep: 'Decide',
  },
  {
    id: 'wrong_arguments',
    label: 'Wrong Arguments',
    description: 'Correct tool is called with invalid parameters, causing the tool call to fail.',
    affectedStep: 'Act',
  },
  {
    id: 'silent_tool_failure',
    label: 'Silent Tool Failure',
    description: 'Tool returns an empty or malformed response without raising an error.',
    affectedStep: 'Act',
  },
  {
    id: 'invalid_data_success',
    label: 'Invalid Data Marked Success',
    description: 'Tool returns a success code but the data is structurally invalid — the hardest failure to detect.',
    affectedStep: 'Observe',
  },
  {
    id: 'infinite_loop',
    label: 'Loop Without Progress',
    description: 'Agent retries repeatedly without a valid exit condition, demonstrating why max_retries matters.',
    affectedStep: 'Iterate',
  },
  {
    id: 'premature_completion',
    label: 'Premature Completion',
    description: 'Agent marks the goal as complete even though only partial results were obtained.',
    affectedStep: 'Observe',
  },
];
