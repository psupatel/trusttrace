'use client';

import { useState } from 'react';
import { ApiMessage, FailureMode, FailureModeConfig } from '@/lib/types';

const CONTEXT_WINDOW = 200_000; // Claude Sonnet 4.6

function estimateTokens(text: string): number {
  // ~4 characters per token — good enough for educational display
  return Math.ceil(text.length / 4);
}

// ---------------------------------------------------------------------------
// Prompt section parser
// ---------------------------------------------------------------------------

interface Section {
  header: string;
  body: string;
  isFailure: boolean;
  isCritical: boolean;
}

function parseSections(prompt: string): Section[] {
  const sections: Section[] = [];
  let current: Section = { header: '', body: '', isFailure: false, isCritical: false };

  for (const line of prompt.split('\n')) {
    if (line.startsWith('## ')) {
      if (current.header || current.body.trim()) sections.push(current);
      const header = line.slice(3).trim();
      current = {
        header,
        body: '',
        isFailure: header.startsWith('FAILURE INJECTION'),
        isCritical: header.includes('CRITICAL') || header.includes('DISCIPLINE'),
      };
    } else {
      current.body += line + '\n';
    }
  }
  if (current.header || current.body.trim()) sections.push(current);
  return sections;
}

// ---------------------------------------------------------------------------
// Prompt tab
// ---------------------------------------------------------------------------

function PromptTab({
  prompt,
  hasActiveFailures,
}: {
  prompt: string;
  hasActiveFailures: boolean;
}) {
  const sections = parseSections(prompt);
  const totalTokens = estimateTokens(prompt);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-slate-500 uppercase tracking-wider">System prompt</span>
        <span className="text-xs font-mono text-slate-500">~{totalTokens.toLocaleString()} tokens</span>
      </div>

      {sections.map((section, i) => {
        const isActiveFailure = section.isFailure && hasActiveFailures;
        return (
          <div
            key={i}
            className={`rounded-md px-3 py-2.5 text-[13px] font-mono leading-relaxed ${
              isActiveFailure
                ? 'bg-amber-950/40 border border-amber-700/40'
                : 'bg-slate-900/60 border border-slate-800'
            }`}
          >
            {section.header && (
              <div
                className={`font-semibold text-xs uppercase tracking-widest mb-2 pb-1.5 border-b ${
                  isActiveFailure
                    ? 'text-amber-400 border-amber-800/50'
                    : section.isCritical
                    ? 'text-blue-400 border-slate-700/50'
                    : 'text-slate-400 border-slate-700/50'
                }`}
              >
                {section.header}
                {isActiveFailure && (
                  <span className="ml-2 px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded text-[11px] normal-case font-normal">
                    active
                  </span>
                )}
              </div>
            )}
            <pre
              className={`whitespace-pre-wrap break-words ${
                isActiveFailure ? 'text-amber-200/80' : 'text-slate-400'
              }`}
            >
              {section.body.trim()}
            </pre>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Context tab
// ---------------------------------------------------------------------------

function ContextTab({
  systemPrompt,
  apiMessages,
}: {
  systemPrompt: string;
  apiMessages: ApiMessage[];
}) {
  const systemTokens = estimateTokens(systemPrompt);
  const historyTokens = apiMessages.reduce((n, m) => n + estimateTokens(m.content), 0);
  const totalTokens = systemTokens + historyTokens;
  const pct = Math.min((totalTokens / CONTEXT_WINDOW) * 100, 100);
  const barColor = pct > 80 ? 'bg-red-400' : pct > 50 ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div className="space-y-3">
      {/* Token usage */}
      <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Context window used</span>
          <span className="font-mono text-slate-200">
            ~{totalTokens.toLocaleString()}
            <span className="text-slate-500"> / {(CONTEXT_WINDOW / 1000).toFixed(0)}k</span>
          </span>
        </div>
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${Math.max(pct, 0.3)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-600">
          <span>system ~{systemTokens.toLocaleString()} tok</span>
          <span>history ~{historyTokens.toLocaleString()} tok</span>
        </div>
      </div>

      {/* System prompt entry */}
      <div className="rounded-lg border border-slate-700/60 bg-slate-800/30 px-3 py-2.5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-violet-400">system</span>
          <span className="text-xs font-mono text-slate-600">~{systemTokens.toLocaleString()} tok</span>
        </div>
        <p className="text-xs text-slate-500 italic">
          Instructions, scenario config, failure injections, tool list, output format…
        </p>
      </div>

      {/* Message history */}
      {apiMessages.length === 0 ? (
        <p className="text-xs text-slate-600 italic text-center py-6">
          No messages yet — history grows as the loop runs.
        </p>
      ) : (
        apiMessages.map((msg, i) => {
          const isContinue = msg.content === 'Continue with the next step in the workflow.';
          const tok = estimateTokens(msg.content);
          return (
            <div
              key={i}
              className={`rounded-lg border px-3 py-2.5 ${
                msg.role === 'user'
                  ? 'border-blue-800/40 bg-blue-950/20'
                  : 'border-slate-700/60 bg-slate-800/30'
              } ${isContinue ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    msg.role === 'user' ? 'text-blue-400' : 'text-slate-400'
                  }`}
                >
                  {msg.role}
                  {isContinue && (
                    <span className="ml-1.5 text-slate-600 normal-case font-normal">[internal]</span>
                  )}
                </span>
                <span className="text-xs font-mono text-slate-600">~{tok} tok</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed break-words">{msg.content}</p>
            </div>
          );
        })
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Failures tab
// ---------------------------------------------------------------------------

function FailuresTab({
  failureModes,
  activeFailures,
  onToggleFailure,
  confidenceThreshold,
  onConfidenceChange,
  isStreaming,
}: {
  failureModes: FailureModeConfig[];
  activeFailures: FailureMode[];
  onToggleFailure: (id: FailureMode) => void;
  confidenceThreshold: number;
  onConfidenceChange: (v: number) => void;
  isStreaming: boolean;
}) {
  return (
    <div className="space-y-4">
      {/* Confidence Threshold */}
      <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Confidence Threshold
          </span>
          <span className="text-xs font-mono text-white bg-slate-700 px-2 py-0.5 rounded">
            {confidenceThreshold.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={0.1}
          max={0.99}
          step={0.01}
          value={confidenceThreshold}
          onChange={e => onConfidenceChange(parseFloat(e.target.value))}
          disabled={isStreaming}
          className="w-full h-1.5 accent-blue-400 bg-slate-700 rounded-full disabled:opacity-50"
        />
        <div className="flex justify-between text-xs text-slate-500">
          <span>Act quickly (low bar)</span>
          <span>Clarify first (high bar)</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          If interpret confidence falls below this value, the agent must ask for clarification rather than proceeding.
        </p>
      </div>

      {/* Failure modes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Failure Injection
          </span>
          {activeFailures.length > 0 && (
            <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 border border-red-500/30 rounded text-xs font-semibold">
              {activeFailures.length} active
            </span>
          )}
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Toggle failures to inject them into the next iteration. Each failure targets a specific step in the loop.
        </p>
        <div className="space-y-1.5">
          {failureModes.map(mode => {
            const isActive = activeFailures.includes(mode.id);
            return (
              <button
                key={mode.id}
                onClick={() => onToggleFailure(mode.id)}
                disabled={isStreaming}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-all disabled:opacity-50 ${
                  isActive
                    ? 'border-red-500/60 bg-red-950/50 text-red-200'
                    : 'border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-600 hover:text-slate-100'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className={`mt-0.5 w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center ${
                    isActive ? 'border-red-400 bg-red-400/20' : 'border-slate-600'
                  }`}>
                    {isActive && <span className="text-red-300 text-[10px] leading-none">✓</span>}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{mode.label}</span>
                      <span className={`text-xs flex-shrink-0 ${isActive ? 'text-red-400' : 'text-slate-600'}`}>
                        {mode.affectedStep}
                      </span>
                    </div>
                    <div className={`mt-0.5 leading-relaxed ${isActive ? 'text-red-300/80' : 'text-slate-500'}`}>
                      {mode.description}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface InspectorPanelProps {
  systemPrompt: string;
  apiMessages: ApiMessage[];
  activeFailures: FailureMode[];
  failureModes: FailureModeConfig[];
  onToggleFailure: (id: FailureMode) => void;
  confidenceThreshold: number;
  onConfidenceChange: (v: number) => void;
  isStreaming: boolean;
}

export default function InspectorPanel({
  systemPrompt,
  apiMessages,
  activeFailures,
  failureModes,
  onToggleFailure,
  confidenceThreshold,
  onConfidenceChange,
  isStreaming,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<'prompt' | 'context' | 'failures'>('failures');

  const TAB_LABELS: Record<'prompt' | 'context' | 'failures', string> = {
    failures: 'Failures',
    prompt: 'Prompt',
    context: 'Context',
  };

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex-shrink-0 flex items-center gap-1 px-4 py-2.5 border-b border-slate-800">
        {(['failures', 'prompt', 'context'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === t
                ? 'bg-slate-700 text-slate-100'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {TAB_LABELS[t]}
            {t === 'failures' && activeFailures.length > 0 && (
              <span className="ml-1.5 px-1 py-0.5 bg-red-500/30 text-red-300 rounded text-[11px] font-bold">
                {activeFailures.length}
              </span>
            )}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-600">Dev Tools</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'failures' ? (
          <FailuresTab
            failureModes={failureModes}
            activeFailures={activeFailures}
            onToggleFailure={onToggleFailure}
            confidenceThreshold={confidenceThreshold}
            onConfidenceChange={onConfidenceChange}
            isStreaming={isStreaming}
          />
        ) : tab === 'prompt' ? (
          <PromptTab prompt={systemPrompt} hasActiveFailures={activeFailures.length > 0} />
        ) : (
          <ContextTab systemPrompt={systemPrompt} apiMessages={apiMessages} />
        )}
      </div>
    </div>
  );
}
