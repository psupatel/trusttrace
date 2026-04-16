import Anthropic from '@anthropic-ai/sdk';
import { NextRequest } from 'next/server';
import { buildSystemPrompt } from '@/lib/systemPrompt';
import { SCENARIOS } from '@/lib/scenarios';
import { AgentRequest, AgentStep } from '@/lib/types';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/**
 * Extract AgentStep objects from Claude's response text.
 *
 * First pass: line-by-line (works when Claude outputs compact JSON, one per line).
 * Fallback: brace-depth matching (works when Claude pretty-prints across multiple lines).
 */
function extractSteps(text: string): AgentStep[] {
  const results: AgentStep[] = [];

  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('`')) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object' && typeof obj.step === 'string') {
        results.push(obj as AgentStep);
      }
    } catch {
      // not a complete JSON object on this line
    }
  }

  if (results.length > 0) return results;

  // Fallback: extract top-level JSON objects by tracking brace depth
  let depth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (text[i] === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          const obj = JSON.parse(text.slice(start, i + 1));
          if (obj && typeof obj === 'object' && typeof obj.step === 'string') {
            results.push(obj as AgentStep);
          }
        } catch {
          // malformed segment
        }
        start = -1;
      }
    }
  }

  return results;
}

export async function POST(req: NextRequest) {
  const body: AgentRequest = await req.json();
  const { message, scenarioId, failures, confidenceThreshold, messageHistory = [] } = body;

  const scenario = SCENARIOS.find(s => s.id === scenarioId);
  if (!scenario) {
    return new Response(JSON.stringify({ error: 'Unknown scenario' }), { status: 400 });
  }

  const isFirstIteration = messageHistory.length === 0;
  const systemPrompt = buildSystemPrompt(scenario, failures, confidenceThreshold, isFirstIteration);
  const encoder = new TextEncoder();

  // Build the full message list: prior turns + the current user message
  const messages: Anthropic.MessageParam[] = [
    ...messageHistory.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = await client.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 4096,
          system: systemPrompt,
          messages,
        });

        const fullText = response.content
          .filter((b): b is Anthropic.TextBlock => b.type === 'text')
          .map(b => b.text)
          .join('');

        console.log('[/api/agent] iteration:', isFirstIteration ? 1 : '2+', '| raw (first 300):', fullText.slice(0, 300));

        const steps = extractSteps(fullText);
        console.log('[/api/agent] extracted', steps.length, 'steps:', steps.map(s => s.step));

        if (steps.length === 0) {
          controller.enqueue(
            encoder.encode(JSON.stringify({ step: 'api_error', message: 'Claude returned no valid JSON steps. Raw: ' + fullText.slice(0, 300) }) + '\n')
          );
          controller.close();
          return;
        }

        // Stream each step back as a single minified JSON line with a short delay
        // so the UI can animate each step lighting up in sequence.
        for (const step of steps) {
          controller.enqueue(encoder.encode(JSON.stringify(step) + '\n'));
          await new Promise(resolve => setTimeout(resolve, 350));
        }

        controller.close();
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Unknown error';
        console.error('[/api/agent] error:', error);
        controller.enqueue(
          encoder.encode(JSON.stringify({ step: 'api_error', message: error }) + '\n')
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
