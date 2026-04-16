'use client';

import { AgentStep, StepStatus } from '@/lib/types';

const STEP_META: Record<string, { label: string; description: string; icon: string }> = {
  interpret: {
    label: 'Interpret Intent',
    description: 'Parse the user\'s request, extract entities, and assess confidence.',
    icon: '◎',
  },
  policy: {
    label: 'Policy / Guardrail',
    description: 'Deterministic rules checked before any LLM reasoning. Cannot be bypassed.',
    icon: '⬡',
  },
  decide: {
    label: 'Decide',
    description: 'Choose the best action given the goal, available tools, and policy constraints.',
    icon: '◈',
  },
  act: {
    label: 'Act',
    description: 'Execute the chosen tool with the correct parameters.',
    icon: '▷',
  },
  observe: {
    label: 'Observe',
    description: 'Interpret the tool\'s result and assess whether the goal was actually achieved.',
    icon: '◉',
  },
  iterate: {
    label: 'Iterate',
    description: 'Decide whether to loop again or exit. Apply exit conditions and retry limits.',
    icon: '↻',
  },
};

const STATUS_STYLES: Record<StepStatus, { border: string; bg: string; badge: string; label: string; dot: string }> = {
  idle: {
    border: 'border-slate-700',
    bg: 'bg-slate-800/50',
    badge: 'bg-slate-700 text-slate-400',
    label: 'Waiting',
    dot: 'bg-slate-600',
  },
  active: {
    border: 'border-blue-500',
    bg: 'bg-slate-800/80',
    badge: 'bg-blue-500/30 text-blue-200',
    label: 'Running',
    dot: 'bg-blue-400 animate-pulse',
  },
  success: {
    border: 'border-emerald-500/60',
    bg: 'bg-slate-800/80',
    badge: 'bg-emerald-500/20 text-emerald-300',
    label: 'Success',
    dot: 'bg-emerald-400',
  },
  failure: {
    border: 'border-red-500/60',
    bg: 'bg-slate-800/80',
    badge: 'bg-red-500/20 text-red-300',
    label: 'Failed',
    dot: 'bg-red-400',
  },
  partial: {
    border: 'border-amber-500/60',
    bg: 'bg-slate-800/80',
    badge: 'bg-amber-500/20 text-amber-300',
    label: 'Partial',
    dot: 'bg-amber-400',
  },
  skipped: {
    border: 'border-slate-700',
    bg: 'bg-slate-800/40',
    badge: 'bg-slate-700/80 text-slate-500',
    label: 'Skipped',
    dot: 'bg-slate-600',
  },
  waiting: {
    border: 'border-amber-500/60',
    bg: 'bg-slate-800/80',
    badge: 'bg-amber-500/20 text-amber-300',
    label: 'Waiting',
    dot: 'bg-amber-400 animate-pulse',
  },
};

function ConfidenceMeter({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 75 ? 'bg-emerald-400' : pct >= 50 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-mono text-slate-300">{pct}%</span>
    </div>
  );
}

function DataBlock({ data }: { data: unknown }) {
  if (data === null || data === undefined) return null;
  return (
    <pre className="mt-2 p-2.5 bg-slate-900 rounded-md text-xs font-mono text-slate-200 overflow-x-auto border border-slate-700 leading-relaxed">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function AnnotationBox({
  label,
  content,
  variant,
}: {
  label: string;
  content: string;
  variant: 'failure' | 'mitigation';
}) {
  const styles =
    variant === 'failure'
      ? 'bg-red-950/60 border-red-500/40 text-red-200'
      : 'bg-blue-950/60 border-blue-500/40 text-blue-200';
  const labelStyles = variant === 'failure' ? 'text-red-400' : 'text-blue-400';
  return (
    <div className={`mt-3 p-3 rounded-md border text-xs leading-relaxed ${styles}`}>
      <span className={`font-semibold uppercase tracking-wider text-xs ${labelStyles}`}>
        {label}
      </span>
      <p className="mt-1">{content}</p>
    </div>
  );
}

interface StepCardProps {
  stepKey: string;
  data?: AgentStep;
  status: StepStatus;
  index: number;
}

export default function StepCard({ stepKey, data, status, index }: StepCardProps) {
  const meta = STEP_META[stepKey];
  const styles = STATUS_STYLES[status];

  // significant: false means the step ran but produced no new work this iteration.
  // Treat missing field as true (first iteration, or step not yet populated).
  const isSignificant = !data || (data as Record<string, unknown>).significant !== false;

  const renderContent = () => {
    if (!data || status === 'idle') return null;

    switch (data.step) {
      case 'interpret': {
        return (
          <div className="space-y-2">
            <Row label="Goal" value={data.goal} />
            <div>
              <span className="text-xs text-slate-400 uppercase tracking-wider">Confidence</span>
              <ConfidenceMeter value={data.confidence} />
            </div>
            {data.entities && Object.keys(data.entities).length > 0 && (
              <div>
                <span className="text-xs text-slate-400 uppercase tracking-wider">Entities</span>
                <DataBlock data={data.entities} />
              </div>
            )}
            {data.clarification_needed && (
              <div className="mt-2 p-2.5 bg-amber-950/60 border border-amber-500/40 rounded-md">
                <span className="text-xs font-semibold text-amber-300 uppercase tracking-wider">Clarification required</span>
                <p className="mt-1 text-sm text-amber-200/80">Confidence is below threshold — the agent will decide how to ask in the next step.</p>
              </div>
            )}
          </div>
        );
      }
      case 'policy': {
        return (
          <div className="space-y-2">
            <Row label="Rule Checked" value={data.rule_checked} />
            <Row label="Decision" value={data.passed ? 'ALLOW' : 'BLOCK'} valueClass={data.passed ? 'text-emerald-300 font-semibold' : 'text-red-300 font-semibold'} />
            {data.reason && <Row label="Reason" value={data.reason} />}
          </div>
        );
      }
      case 'decide': {
        return (
          <div className="space-y-2">
            <Row label="Action" value={data.action} valueClass="text-blue-200" />
            <Row label="Reason" value={data.reason} />
            {data.alternatives?.length > 0 && (
              <div>
                <span className="text-xs text-slate-400 uppercase tracking-wider">Alternatives Considered</span>
                <ul className="mt-1.5 space-y-1">
                  {data.alternatives.map((a, i) => (
                    <li key={i} className="text-xs text-slate-300 pl-2.5 border-l-2 border-slate-600">
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <span className="text-xs text-slate-400 uppercase tracking-wider">Decision Confidence</span>
              <ConfidenceMeter value={data.confidence} />
            </div>
          </div>
        );
      }
      case 'act': {
        return (
          <div className="space-y-2">
            <Row label="Tool" value={data.tool} valueClass="font-mono text-violet-300" />
            {data.params && Object.keys(data.params).length > 0 && (
              <div>
                <span className="text-xs text-slate-400 uppercase tracking-wider">Parameters</span>
                <DataBlock data={data.params} />
              </div>
            )}
            <div>
              <span className="text-xs text-slate-400 uppercase tracking-wider">Result</span>
              <DataBlock data={data.result} />
            </div>
          </div>
        );
      }
      case 'observe': {
        const outcomeColor =
          data.outcome === 'success'
            ? 'text-emerald-300 font-semibold'
            : data.outcome === 'failure'
            ? 'text-red-300 font-semibold'
            : 'text-amber-300 font-semibold';
        return (
          <div className="space-y-2">
            <Row label="Outcome" value={data.outcome.toUpperCase()} valueClass={outcomeColor} />
            <Row label="Goal Progress" value={data.goal_progress} />
            <Row label="Assessment" value={data.notes} />
            <Row label="Next Hint" value={data.next_hint} valueClass="text-blue-200" />
          </div>
        );
      }
      case 'iterate': {
        return (
          <div className="space-y-2">
            <Row label="Loop Count" value={`${data.loop_count}`} />
            <Row label="Goal Achieved" value={data.goal_achieved ? 'Yes' : 'No'} valueClass={data.goal_achieved ? 'text-emerald-300 font-semibold' : 'text-slate-200'} />
            <Row label="What Changed" value={data.what_changed} />
            <Row label="Exit Condition" value={data.exit_condition} valueClass="text-blue-200" />
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div
      className={`rounded-xl border transition-all duration-300 overflow-hidden ${
        isSignificant ? `${styles.border} ${styles.bg}` : 'border-slate-800 bg-slate-900/20'
      } ${status === 'active' ? 'shadow-lg shadow-blue-500/10' : ''}`}
    >
      {/* Header */}
      <div className={`flex items-start gap-3 px-4 py-3 ${isSignificant ? '' : 'opacity-40'}`}>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-slate-500 font-mono text-xs">{String(index + 1).padStart(2, '0')}</span>
          <div className={`w-2 h-2 rounded-full mt-0.5 ${isSignificant ? styles.dot : 'bg-slate-700'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white">{meta?.label}</span>
            {isSignificant ? (
              <span className={`text-xs font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full ${styles.badge}`}>
                {styles.label}
              </span>
            ) : (
              <span className="text-xs font-medium text-slate-600 px-2 py-0.5 rounded-full bg-slate-800/60 border border-slate-700/50">
                unchanged
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{meta?.description}</p>
        </div>
      </div>

      {/* Content */}
      {data && status !== 'idle' && data.step !== 'state' && data.step !== 'user_message' && (
        <div className={`px-4 pb-4 border-t pt-3 ${isSignificant ? 'border-slate-700' : 'border-slate-800 opacity-35'}`}>
          {renderContent()}
          {data.failure_explanation && (
            <AnnotationBox
              label="What Went Wrong"
              content={data.failure_explanation}
              variant="failure"
            />
          )}
          {data.mitigation && (
            <AnnotationBox
              label="Architectural Mitigation"
              content={data.mitigation}
              variant="mitigation"
            />
          )}
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  valueClass = 'text-slate-200',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div>
      <span className="text-xs text-slate-400 uppercase tracking-wider">{label}</span>
      <p className={`text-sm mt-0.5 leading-relaxed ${valueClass}`}>{value}</p>
    </div>
  );
}
