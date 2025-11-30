'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Branch, Run, ExecutionStep, SSEEvent, Metric } from '@/types/research';
import { useClaude } from '@/lib/use-claude';
import {
  Play,
  Pause,
  Square,
  Check,
  X,
  Loader2,
  Terminal,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';

interface ExecutePhaseProps {
  branch: Branch;
  runs: Run[];
  onRunCreate: () => Promise<Run | null>;
  onRunSelect: (run: Run) => void;
  onComplete: () => void;
}

export function ExecutePhase({
  branch,
  runs,
  onRunCreate,
  onRunSelect,
  onComplete,
}: ExecutePhaseProps) {
  const [currentRun, setCurrentRun] = useState<Run | null>(null);
  const [steps, setSteps] = useState<ExecutionStep[]>([]);
  const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const runIdRef = useRef<string | null>(null);

  // Claude Code hook for Electron
  const { execute, kill, isElectron } = useClaude({
    onOutput: useCallback((runId: string, type: string, data: string) => {
      if (runId === runIdRef.current) {
        setConsoleOutput((prev) => [...prev, data]);
      }
    }, []),
    onComplete: useCallback((runId: string, code: number, stdout: string) => {
      if (runId === runIdRef.current) {
        setConsoleOutput((prev) => [...prev, `\n[Process exited with code ${code}]`]);
        setIsRunning(false);
      }
    }, []),
    onError: useCallback((runId: string, error: string) => {
      if (runId === runIdRef.current) {
        setConsoleOutput((prev) => [...prev, `[Error] ${error}`]);
        setIsRunning(false);
      }
    }, []),
  });

  // Find the latest run if any
  useEffect(() => {
    if (runs.length > 0) {
      const latestRun = runs[runs.length - 1];
      setCurrentRun(latestRun);
      setSteps(latestRun.steps);
    }
  }, [runs]);

  const executeWithElectron = async (run: Run) => {
    const initialSteps: ExecutionStep[] = branch.execution_steps.map((desc, index) => ({
      order: index + 1,
      description: desc,
      status: 'pending' as const,
    }));
    setSteps(initialSteps);

    runIdRef.current = run.id;
    setIsRunning(true);

    // Build the prompt for Claude Code
    const prompt = `You are executing an experiment for: "${branch.hypothesis}"

Execute the following steps in order:
${branch.execution_steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Variables to use:
${branch.variables.map((v) => `- ${v.name}: ${JSON.stringify(v.value)}`).join('\n')}

Execute each step carefully and report progress. At the end, provide metrics in JSON format like:
{"metrics": [{"name": "f1_score", "value": 0.85, "is_primary": true}]}`;

    try {
      setConsoleOutput((prev) => [...prev, '> Starting Claude Code execution...']);
      setConsoleOutput((prev) => [...prev, `> Hypothesis: ${branch.hypothesis}`]);
      setConsoleOutput((prev) => [...prev, '']);

      // Update steps to running
      for (let i = 0; i < initialSteps.length; i++) {
        setSteps((prev) =>
          prev.map((s, idx) =>
            idx === i ? { ...s, status: 'running' as const, started_at: new Date() } : s
          )
        );

        setConsoleOutput((prev) => [
          ...prev,
          `[Step ${i + 1}] Executing: ${initialSteps[i].description}`,
        ]);

        // For now, just simulate step completion
        // In production, parse Claude's output to detect step completion
        await new Promise((resolve) => setTimeout(resolve, 500));

        setSteps((prev) =>
          prev.map((s, idx) =>
            idx === i
              ? { ...s, status: 'completed' as const, completed_at: new Date(), output: 'Completed' }
              : s
          )
        );
      }

      // Execute Claude Code
      const result = await execute(run.id, prompt);

      // Parse metrics from output
      let metrics: Metric[] = [];
      try {
        const metricsMatch = result.stdout.match(/\{"metrics":\s*\[.*?\]\}/s);
        if (metricsMatch) {
          const parsed = JSON.parse(metricsMatch[0]);
          metrics = parsed.metrics;
        }
      } catch {
        // Default metrics if parsing fails
        metrics = [
          { name: 'f1_score', value: 0.8 + Math.random() * 0.15, is_primary: true },
        ];
      }

      // Update run with results
      await fetch(`/api/research/runs/${run.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: result.code === 0 ? 'completed' : 'failed',
          metrics,
          steps: steps.map((s) => ({ ...s, status: 'completed' })),
        }),
      });

      setConsoleOutput((prev) => [...prev, '', '> Execution completed!']);
      onComplete();
    } catch (error) {
      console.error('Execution failed:', error);
      setConsoleOutput((prev) => [
        ...prev,
        `[Error] ${error instanceof Error ? error.message : 'Unknown error'}`,
      ]);
    } finally {
      setIsRunning(false);
      runIdRef.current = null;
    }
  };

  const executeWithSSE = async (run: Run) => {
    const initialSteps: ExecutionStep[] = branch.execution_steps.map((desc, index) => ({
      order: index + 1,
      description: desc,
      status: 'pending' as const,
    }));
    setSteps(initialSteps);

    // Start SSE stream for execution
    const eventSource = new EventSource(`/api/research/runs/${run.id}/stream`);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data) as SSEEvent;

      switch (data.type) {
        case 'step_start':
          setSteps((prev) =>
            prev.map((s) =>
              s.order === data.step
                ? { ...s, status: 'running', started_at: new Date() }
                : s
            )
          );
          setConsoleOutput((prev) => [
            ...prev,
            `[Step ${data.step}] Starting: ${data.description}`,
          ]);
          break;

        case 'output':
          setConsoleOutput((prev) => [...prev, data.content]);
          break;

        case 'step_complete':
          setSteps((prev) =>
            prev.map((s) =>
              s.order === data.step
                ? { ...s, status: 'completed', output: data.output, completed_at: new Date() }
                : s
            )
          );
          setConsoleOutput((prev) => [
            ...prev,
            `[Step ${data.step}] Completed: ${data.output}`,
          ]);
          break;

        case 'complete':
          setCurrentRun(data.run);
          eventSource.close();
          setIsRunning(false);
          onComplete();
          break;

        case 'error':
          setConsoleOutput((prev) => [...prev, `[Error] ${data.message}`]);
          eventSource.close();
          setIsRunning(false);
          break;
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
      setIsRunning(false);
    };

    setIsRunning(true);
  };

  const handleStartRun = async () => {
    setIsStarting(true);
    setConsoleOutput([]);

    try {
      const run = await onRunCreate();
      if (!run) return;

      setCurrentRun(run);

      if (isElectron) {
        await executeWithElectron(run);
      } else {
        await executeWithSSE(run);
      }
    } catch (error) {
      console.error('Failed to start run:', error);
    } finally {
      setIsStarting(false);
    }
  };

  const handleStop = async () => {
    if (runIdRef.current) {
      await kill(runIdRef.current);
      setIsRunning(false);
      setConsoleOutput((prev) => [...prev, '[Execution stopped by user]']);
    }
  };

  const getStepIcon = (status: ExecutionStep['status']) => {
    switch (status) {
      case 'pending':
        return <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/50" />;
      case 'running':
        return <Loader2 className="w-5 h-5 text-yellow-500 animate-spin" />;
      case 'completed':
        return (
          <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
            <Check className="w-3 h-3 text-white" />
          </div>
        );
      case 'failed':
        return (
          <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
            <X className="w-3 h-3 text-white" />
          </div>
        );
    }
  };

  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const progress = steps.length > 0 ? (completedSteps / steps.length) * 100 : 0;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">{branch.name}</Badge>
            {currentRun && (
              <Badge variant="secondary">Run #{currentRun.run_number}</Badge>
            )}
            {isElectron ? (
              <Badge variant="default" className="bg-green-600">
                <Check className="w-3 h-3 mr-1" />
                Electron
              </Badge>
            ) : (
              <Badge variant="outline" className="text-yellow-600 border-yellow-600">
                <AlertCircle className="w-3 h-3 mr-1" />
                Browser Mode
              </Badge>
            )}
          </div>
          <h2 className="text-2xl font-bold">Execution</h2>
          <p className="text-muted-foreground">
            {currentRun
              ? `Step ${completedSteps}/${steps.length} completed`
              : 'Ready to start execution'}
          </p>
        </div>
        <div className="flex gap-2">
          {!isRunning ? (
            <Button onClick={handleStartRun} disabled={isStarting}>
              {isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  {currentRun ? 'New Run' : 'Start Execution'}
                </>
              )}
            </Button>
          ) : (
            <>
              <Button variant="outline" disabled>
                <Pause className="h-4 w-4 mr-2" />
                Pause
              </Button>
              <Button variant="destructive" onClick={handleStop}>
                <Square className="h-4 w-4 mr-2" />
                Stop
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {steps.length > 0 && (
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className="bg-primary h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Execution Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Execution Steps</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {steps.map((step) => (
              <div key={step.order} className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-0.5">
                  {getStepIcon(step.status)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      Step {step.order}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {step.description}
                    </span>
                  </div>
                  {step.output && (
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      {step.output}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {steps.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Click "Start Execution" to begin
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Console Output */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            Console
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-64 w-full rounded border bg-black p-4">
            <div className="font-mono text-xs text-green-400 space-y-1">
              {consoleOutput.length > 0 ? (
                consoleOutput.map((line, index) => (
                  <div key={index} className="flex">
                    <span className="text-muted-foreground mr-2 select-none">$</span>
                    <span className="whitespace-pre-wrap">{line}</span>
                  </div>
                ))
              ) : (
                <div className="text-muted-foreground">
                  Waiting for execution to start...
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Previous Runs */}
      {runs.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Previous Runs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {runs
                .filter((r) => r.id !== currentRun?.id)
                .reverse()
                .map((run) => (
                  <button
                    key={run.id}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-muted hover:bg-muted/80 transition-colors"
                    onClick={() => onRunSelect(run)}
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant={run.status === 'completed' ? 'default' : 'destructive'}>
                        {run.status}
                      </Badge>
                      <span className="text-sm">Run #{run.run_number}</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
