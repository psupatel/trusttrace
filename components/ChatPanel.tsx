'use client';

import { useRef, useEffect } from 'react';
import { Scenario, ChatMessage } from '@/lib/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  input: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onContinue: () => void;
  requiresInput: boolean | null;
  isStreaming: boolean;
  scenarios: Scenario[];
  selectedScenario: string;
  onScenarioChange: (id: string) => void;
}

export default function ChatPanel({
  messages,
  input,
  onInputChange,
  onSend,
  onContinue,
  requiresInput,
  isStreaming,
  scenarios,
  selectedScenario,
  onScenarioChange,
}: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && input.trim()) onSend();
    }
  };

  const scenario = scenarios.find(s => s.id === selectedScenario);

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Scenario Selector */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Scenario</label>
        <select
          value={selectedScenario}
          onChange={e => onScenarioChange(e.target.value)}
          disabled={isStreaming}
          className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400/30 disabled:opacity-50 transition-colors"
        >
          {scenarios.map(s => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        {scenario && (
          <p className="text-xs text-slate-400 leading-relaxed">{scenario.description}</p>
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-slate-700" />

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-3 min-h-0">
        {messages.length === 0 && (
          <div className="text-center py-8 space-y-2">
            <p className="text-slate-400 text-sm">No messages yet.</p>
            {scenario && (
              <button
                onClick={() => onInputChange(scenario.defaultMessage)}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors underline underline-offset-2"
              >
                Use default message for this scenario
              </button>
            )}
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600/60 border border-blue-400/50 text-white'
                  : 'bg-slate-700/80 border border-slate-600 text-slate-100'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {isStreaming && (
          <div className="flex justify-start">
            <div className="bg-slate-700/80 border border-slate-600 rounded-xl px-3.5 py-2.5">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="space-y-2">
        {scenario && (
          <div className="rounded-lg border border-blue-800/40 bg-blue-950/30 px-3 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">Teaching moment</span>
            <p className="mt-1 text-sm text-slate-300 leading-relaxed">{scenario.teachingMoment}</p>
          </div>
        )}

        {/* When the loop is paused waiting for Continue, show a label explaining why input is locked */}
        {requiresInput === false && !isStreaming && (
          <p className="text-[13px] text-slate-500 text-center">
            Use <span className="text-emerald-400 font-medium">Continue to next step</span> in the panel →
          </p>
        )}

        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              requiresInput === true
                ? 'Type your response... (Enter to send)'
                : 'Type a message... (Enter to send)'
            }
            rows={2}
            disabled={isStreaming || requiresInput === false}
            className={`flex-1 bg-slate-800 border rounded-lg px-3 py-2 text-sm placeholder-slate-500 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400/30 resize-none transition-colors ${
              requiresInput === false
                ? 'border-slate-700 text-slate-600 cursor-not-allowed opacity-40'
                : 'border-slate-600 text-slate-100 disabled:opacity-50'
            }`}
          />
          <button
            onClick={onSend}
            disabled={isStreaming || requiresInput === false || !input.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-lg text-sm font-semibold transition-colors flex-shrink-0 self-end"
          >
            {isStreaming ? '...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
