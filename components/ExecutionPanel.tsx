'use client';

import { AgentStep, StateSnapshot, StepStatus } from '@/lib/types';
import StepCard from './StepCard';
import StatePanel from './StatePanel';

const STEP_ORDER = ['interpret', 'policy', 'decide', 'act', 'observe', 'iterate'];

interface ExecutionPanelProps {
  steps: Partial<Record<string, AgentStep>>;
  activeStep: string | null;
  state: StateSnapshot | null;
  isStreaming: boolean;
  iterationCount: number;
  requiresInput: boolean | null;
  onContinue: () => void;
}

function getStatus(
  stepKey: string,
  stepData: AgentStep | undefined,
  activeStep: string | null,
  isStreaming: boolean
): StepStatus {
  if (activeStep === stepKey && isStreaming) return 'active';
  if (!stepData) return 'idle';
  if ('status' in stepData && typeof stepData.status === 'string') {
    return stepData.status as StepStatus;
  }
  return 'success';
}

export default function ExecutionPanel({
  steps,
  activeStep,
  state,
  isStreaming,
  iterationCount,
  requiresInput,
  onContinue,
}: ExecutionPanelProps) {
  const hasSteps = Object.keys(steps).length > 0;
  const showContinue = requiresInput === false && !isStreaming && hasSteps;

  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pr-1">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-sm font-semibold text-slate-200">Execution Loop</span>
        {iterationCount > 0 && !isStreaming && (
          <span className="text-xs font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
            iteration {iterationCount}
          </span>
        )}
        {isStreaming && (
          <span className="flex items-center gap-1.5 text-xs text-blue-400">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Running
          </span>
        )}
        {!isStreaming && !hasSteps && (
          <span className="text-xs text-slate-600">Send a message to watch the agent work.</span>
        )}
      </div>

      <div className="space-y-2.5">
        {STEP_ORDER.map((stepKey, index) => (
          <StepCard
            key={stepKey}
            stepKey={stepKey}
            data={steps[stepKey]}
            status={getStatus(stepKey, steps[stepKey], activeStep, isStreaming)}
            index={index}
          />
        ))}
      </div>

      <div className="mt-2">
        <StatePanel state={state} />
      </div>

      {/* Continue button — advances the agent loop without user input */}
      {showContinue && (
        <button
          onClick={onContinue}
          className="mt-2 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <span>Continue to next step</span>
          <span className="text-base leading-none">→</span>
        </button>
      )}
    </div>
  );
}
