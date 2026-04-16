'use client';

import { StateSnapshot } from '@/lib/types';

interface StatePanelProps {
  state: StateSnapshot | null;
}

export default function StatePanel({ state }: StatePanelProps) {
  const entries = state
    ? Object.entries(state).filter(([k]) => k !== 'step')
    : null;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/60 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-700">
        <div className="w-2 h-2 rounded-full bg-violet-400" />
        <span className="text-xs font-semibold text-slate-200 uppercase tracking-wider">Live State</span>
        <span className="text-xs text-slate-500 ml-1">— agent state object, updated each loop</span>
      </div>
      <div className="px-4 py-3">
        {!entries ? (
          <p className="text-xs text-slate-500 italic">State will appear here once the agent begins executing.</p>
        ) : (
          <div className="flex flex-wrap gap-x-5 gap-y-2.5">
            {entries.map(([key, value]) => {
              const isTrue = value === true;
              const isFalse = value === false;
              const isNumber = typeof value === 'number';
              const valueStr =
                value === null ? 'null' : typeof value === 'object' ? JSON.stringify(value) : String(value);
              const valueClass = isTrue
                ? 'text-emerald-300'
                : isFalse
                ? 'text-red-300'
                : isNumber
                ? 'text-amber-300'
                : 'text-slate-100';
              return (
                <div key={key} className="flex items-baseline gap-1.5">
                  <span className="text-xs text-slate-400 font-mono">{key}:</span>
                  <span className={`text-xs font-mono font-semibold ${valueClass}`}>{valueStr}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
