import { NextRequest } from 'next/server';
import { getRunById, updateRunStatus, updateRunSteps, updateRunMetrics, appendAgentLog } from '@/lib/repositories/runs';
import { getBranchById } from '@/lib/repositories/branches';
import { ExecutionStep, Metric, SSEEvent } from '@/types/research';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  const run = await getRunById(id);
  if (!run) {
    return new Response('Run not found', { status: 404 });
  }

  const branch = await getBranchById(run.branch_id);
  if (!branch) {
    return new Response('Branch not found', { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SSEEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        // Mark run as started
        await updateRunStatus(id, 'running', { started_at: new Date() });

        // Log initial thinking
        await appendAgentLog(id, {
          type: 'thinking',
          timestamp: new Date(),
          content: `Starting experiment: ${branch.hypothesis}`,
        });
        send({ type: 'agent_log', entry: { type: 'thinking', timestamp: new Date(), content: `Starting experiment: ${branch.hypothesis}` } });

        // Execute each step
        const steps: ExecutionStep[] = branch.execution_steps.map((desc, index) => ({
          order: index + 1,
          description: desc,
          status: 'pending' as const,
        }));

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];

          // Start step
          step.status = 'running';
          step.started_at = new Date();
          await updateRunSteps(id, steps);

          send({ type: 'step_start', step: step.order, description: step.description });

          // Log tool call
          await appendAgentLog(id, {
            type: 'tool_call',
            timestamp: new Date(),
            tool_name: 'Bash',
            tool_input: { command: `# Executing: ${step.description}` },
          });
          send({
            type: 'agent_log',
            entry: {
              type: 'tool_call',
              timestamp: new Date(),
              tool_name: 'Bash',
              tool_input: { command: `# Executing: ${step.description}` },
            },
          });

          // Simulate execution time (1-3 seconds per step)
          await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000));

          // Send progress output
          send({ type: 'output', content: `Executing step ${step.order}: ${step.description}...` });

          // Log tool result
          const stepOutput = `Step ${step.order} completed successfully`;
          await appendAgentLog(id, {
            type: 'tool_result',
            timestamp: new Date(),
            tool_name: 'Bash',
            result: stepOutput,
          });
          send({
            type: 'agent_log',
            entry: {
              type: 'tool_result',
              timestamp: new Date(),
              tool_name: 'Bash',
              result: stepOutput,
            },
          });

          // Complete step
          step.status = 'completed';
          step.completed_at = new Date();
          step.output = stepOutput;
          await updateRunSteps(id, steps);

          send({ type: 'step_complete', step: step.order, output: stepOutput });
        }

        // Generate mock metrics
        const metrics: Metric[] = [
          { name: 'f1_score', value: 0.75 + Math.random() * 0.2, is_primary: true },
          { name: 'precision', value: 0.7 + Math.random() * 0.25 },
          { name: 'recall', value: 0.7 + Math.random() * 0.25 },
          { name: 'latency_ms', value: 200 + Math.random() * 100, unit: 'ms' },
        ];
        await updateRunMetrics(id, metrics);
        send({ type: 'metrics', metrics });

        // Mark run as completed
        const completedRun = await updateRunStatus(id, 'completed', {
          completed_at: new Date(),
          duration_ms: Date.now() - new Date(run.created_at).getTime(),
        });

        // Log completion
        await appendAgentLog(id, {
          type: 'message',
          timestamp: new Date(),
          content: `Experiment completed. Primary metric (f1_score): ${(metrics[0].value * 100).toFixed(1)}%`,
        });

        if (completedRun) {
          send({ type: 'complete', run: completedRun });
        }
      } catch (error) {
        console.error('Execution error:', error);

        // Log error
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await appendAgentLog(id, {
          type: 'error',
          timestamp: new Date(),
          error: errorMessage,
        });

        await updateRunStatus(id, 'failed');
        send({ type: 'error', message: errorMessage });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
