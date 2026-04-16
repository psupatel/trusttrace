'use client';

import { useState, useCallback, useMemo } from 'react';
import ChatPanel from '@/components/ChatPanel';
import ExecutionPanel from '@/components/ExecutionPanel';
import InspectorPanel from '@/components/InspectorPanel';
import {
  AgentStep,
  ApiMessage,
  ChatMessage,
  FailureMode,
  StateSnapshot,
  UserMessageStep,
} from '@/lib/types';
import { SCENARIOS, FAILURE_MODES } from '@/lib/scenarios';
import { buildSystemPrompt } from '@/lib/systemPrompt';

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [apiMessages, setApiMessages] = useState<ApiMessage[]>([]);

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState(SCENARIOS[0].id);
  const [activeFailures, setActiveFailures] = useState<FailureMode[]>([]);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.7);

  const [steps, setSteps] = useState<Partial<Record<string, AgentStep>>>({});
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<StateSnapshot | null>(null);
  const [iterationCount, setIterationCount] = useState(0);
  const [requiresInput, setRequiresInput] = useState<boolean | null>(null);

  const [showInspector, setShowInspector] = useState(true);

  // Compute the live system prompt from current UI state so the inspector always reflects reality.
  const currentSystemPrompt = useMemo(() => {
    const scenario = SCENARIOS.find(s => s.id === selectedScenario);
    if (!scenario) return '';
    const isFirstIteration = apiMessages.length === 0;
    return buildSystemPrompt(scenario, activeFailures, confidenceThreshold, isFirstIteration);
  }, [selectedScenario, activeFailures, confidenceThreshold, apiMessages.length]);

  const handleScenarioChange = useCallback((id: string) => {
    setSelectedScenario(id);
    setMessages([]);
    setApiMessages([]);
    setSteps({});
    setActiveStep(null);
    setAgentState(null);
    setIterationCount(0);
    setRequiresInput(null);
  }, []);

  const handleToggleFailure = useCallback((id: FailureMode) => {
    setActiveFailures(prev =>
      prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]
    );
  }, []);

  const callIteration = useCallback(async (
    text: string,
    history: ApiMessage[],
  ): Promise<{
    collectedSteps: Partial<Record<string, AgentStep>>;
    error?: string;
  }> => {
    setSteps({});
    setActiveStep(null);
    setAgentState(null);

    const collected: Partial<Record<string, AgentStep>> = {};
    let buffer = '';

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          scenarioId: selectedScenario,
          failures: activeFailures,
          confidenceThreshold,
          messageHistory: history,
        }),
      });

      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          let parsed: { step: string; message?: string } | null = null;
          try { parsed = JSON.parse(trimmed); } catch { /* partial */ }
          if (parsed) {
            if (parsed.step === 'api_error') throw new Error(parsed.message ?? 'API error');
            else if (parsed.step === 'state') {
              setAgentState(parsed as StateSnapshot);
              setActiveStep(null);
            } else {
              collected[parsed.step] = parsed as AgentStep;
              setSteps({ ...collected });
              if (parsed.step !== 'user_message') setActiveStep(parsed.step);
            }
          }
        }
      }

      if (buffer.trim()) {
        try {
          const parsed = JSON.parse(buffer.trim()) as { step: string; message?: string };
          if (parsed.step === 'api_error') throw new Error(parsed.message ?? 'API error');
          else if (parsed.step === 'state') setAgentState(parsed as StateSnapshot);
          else { collected[parsed.step] = parsed as AgentStep; setSteps({ ...collected }); }
        } catch (e) { if (e instanceof Error && e.message) throw e; }
      }

      return { collectedSteps: collected };
    } catch (err) {
      return { collectedSteps: collected, error: err instanceof Error ? err.message : 'Unknown error' };
    }
  }, [selectedScenario, activeFailures, confidenceThreshold]);

  const runIteration = useCallback(async (text: string, showUserMessage: boolean) => {
    if (isStreaming) return;
    setIsStreaming(true);
    if (showUserMessage) {
      setInput('');
      setMessages(prev => [...prev, { role: 'user', content: text }]);
    }

    const history = apiMessages;

    try {
      const { collectedSteps, error } = await callIteration(text, history);
      if (error) throw new Error(error);

      setIterationCount(prev => prev + 1);

      const userMsgStep = collectedSteps['user_message'] as UserMessageStep | undefined;
      const agentContent = userMsgStep?.content ?? 'Step complete.';
      const nextRequiresInput = userMsgStep?.requires_input ?? true;

      setMessages(prev => [...prev, { role: 'assistant', content: agentContent }]);
      setApiMessages(prev => [
        ...prev,
        { role: 'user', content: text },
        { role: 'assistant', content: agentContent },
      ]);
      setRequiresInput(nextRequiresInput);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${errorMsg}` }]);
    } finally {
      setIsStreaming(false);
      setActiveStep(null);
    }
  }, [isStreaming, apiMessages, callIteration]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text) return;
    await runIteration(text, true);
  }, [input, runIteration]);

  const handleContinue = useCallback(async () => {
    await runIteration('Continue with the next step in the workflow.', false);
  }, [runIteration]);

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center">
            <span className="text-white text-xs font-bold">T</span>
          </div>
          <span className="text-sm font-semibold text-slate-100">TrustTrace</span>
        </div>
        <div className="flex items-center gap-3">
          {iterationCount > 0 && (
            <span className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
              iteration {iterationCount}
            </span>
          )}
          {activeFailures.length > 0 && (
            <span className="text-xs font-semibold uppercase tracking-widest px-2 py-1 bg-red-950/50 text-red-400 border border-red-500/30 rounded-full">
              {activeFailures.length} failure{activeFailures.length > 1 ? 's' : ''} injected
            </span>
          )}
          <button
            onClick={() => setShowInspector(v => !v)}
            className={`text-xs font-semibold uppercase tracking-widest px-2.5 py-1 rounded-md border transition-colors ${
              showInspector
                ? 'bg-violet-900/40 text-violet-300 border-violet-700/50'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            Dev Tools
          </button>
          <span className="text-xs text-slate-600 font-mono">claude-sonnet-4-6</span>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left — chat + controls */}
        <aside className="w-80 flex-shrink-0 flex flex-col border-r border-slate-700 bg-slate-900 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4">
            <ChatPanel
              messages={messages}
              input={input}
              onInputChange={setInput}
              onSend={handleSend}
              onContinue={handleContinue}
              requiresInput={requiresInput}
              isStreaming={isStreaming}
              scenarios={SCENARIOS}
              selectedScenario={selectedScenario}
              onScenarioChange={handleScenarioChange}
            />
          </div>
        </aside>

        {/* Center — execution loop */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-950 border-r border-slate-800">
          <div className="flex-1 overflow-y-auto p-5">
            <ExecutionPanel
              steps={steps}
              activeStep={activeStep}
              state={agentState}
              isStreaming={isStreaming}
              iterationCount={iterationCount}
              requiresInput={requiresInput}
              onContinue={handleContinue}
            />
          </div>
        </main>

        {/* Right — inspector (toggleable) */}
        {showInspector && (
          <aside className="w-96 flex-shrink-0 flex flex-col border-l border-slate-800 bg-slate-950/80 overflow-hidden">
            <InspectorPanel
              systemPrompt={currentSystemPrompt}
              apiMessages={apiMessages}
              activeFailures={activeFailures}
              failureModes={FAILURE_MODES}
              onToggleFailure={handleToggleFailure}
              confidenceThreshold={confidenceThreshold}
              onConfidenceChange={setConfidenceThreshold}
              isStreaming={isStreaming}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
