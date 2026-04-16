export type StepStatus = 'idle' | 'active' | 'success' | 'failure' | 'partial' | 'skipped' | 'waiting';

export interface InterpretStep {
  step: 'interpret';
  goal: string;
  confidence: number;
  entities: Record<string, string>;
  clarification_needed: boolean;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface PolicyStep {
  step: 'policy';
  passed: boolean;
  rule_checked: string;
  reason?: string;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface DecideStep {
  step: 'decide';
  action: string;
  reason: string;
  alternatives: string[];
  confidence: number;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface ActStep {
  step: 'act';
  tool: string;
  params: Record<string, unknown>;
  result: Record<string, unknown> | null;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface ObserveStep {
  step: 'observe';
  outcome: 'success' | 'failure' | 'partial';
  goal_progress: 'complete' | 'partial' | 'none';
  next_hint: string;
  notes: string;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface IterateStep {
  step: 'iterate';
  loop_count: number;
  goal_achieved: boolean;
  exit_condition: string;
  what_changed: string;
  status: StepStatus;
  failure_explanation?: string;
  mitigation?: string;
}

export interface StateSnapshot {
  step: 'state';
  [key: string]: unknown;
}

export interface UserMessageStep {
  step: 'user_message';
  content: string;
  requires_input: boolean;
}

export type AgentStep =
  | InterpretStep
  | PolicyStep
  | DecideStep
  | ActStep
  | ObserveStep
  | IterateStep
  | StateSnapshot
  | UserMessageStep;

export type FailureMode =
  | 'ambiguous_intent'
  | 'policy_rejection'
  | 'wrong_tool'
  | 'wrong_arguments'
  | 'silent_tool_failure'
  | 'invalid_data_success'
  | 'infinite_loop'
  | 'premature_completion';

export interface FailureModeConfig {
  id: FailureMode;
  label: string;
  description: string;
  affectedStep: string;
}

export interface Scenario {
  id: string;
  label: string;
  domain: string;
  description: string;
  defaultMessage: string;
  tools: string[];
  teachingMoment: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  steps?: AgentStep[];
}

export interface ApiMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentRequest {
  message: string;
  scenarioId: string;
  failures: FailureMode[];
  confidenceThreshold: number;
  messageHistory: ApiMessage[];
}
