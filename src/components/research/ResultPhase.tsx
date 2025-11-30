'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Branch, Run, Metric } from '@/types/research';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Minus,
  Crown,
  Check,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

interface ResultPhaseProps {
  branch: Branch;
  runs: Run[];
  onRunSelect: (run: Run) => void;
  onPromote: () => Promise<void>;
}

interface Comparison {
  baseline_metrics: Metric[];
  diff: Record<string, string>;
}

export function ResultPhase({ branch, runs, onRunSelect, onPromote }: ResultPhaseProps) {
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPromoting, setIsPromoting] = useState(false);

  // Get the best run
  const completedRuns = runs.filter((r) => r.status === 'completed');
  const bestRun = completedRuns.length > 0
    ? completedRuns.reduce((best, run) => {
        const bestPrimary = best.metrics.find((m) => m.is_primary)?.value ?? 0;
        const runPrimary = run.metrics.find((m) => m.is_primary)?.value ?? 0;
        return runPrimary > bestPrimary ? run : best;
      }, completedRuns[0])
    : null;

  // Fetch comparison data
  useEffect(() => {
    if (bestRun) {
      fetch(`/api/research/runs/${bestRun.id}`)
        .then((res) => res.json())
        .then((data) => {
          setComparison(data.comparison);
          setIsLoading(false);
        })
        .catch(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [bestRun]);

  const handlePromote = async () => {
    setIsPromoting(true);
    try {
      await onPromote();
    } finally {
      setIsPromoting(false);
    }
  };

  const getDiffIcon = (diffStr: string) => {
    const value = parseFloat(diffStr);
    if (value > 0) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (value < 0) return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-muted-foreground" />;
  };

  const getDiffColor = (diffStr: string) => {
    const value = parseFloat(diffStr);
    if (value > 0) return 'text-green-500';
    if (value < 0) return 'text-red-500';
    return 'text-muted-foreground';
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!bestRun) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <Card>
          <CardContent className="py-8 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">No Completed Runs</h3>
            <p className="text-sm text-muted-foreground">
              No completed runs found for this branch. Complete an execution to see results.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const primaryMetric = bestRun.metrics.find((m) => m.is_primary);
  const hypothesisVerified =
    primaryMetric && primaryMetric.target
      ? primaryMetric.value >= primaryMetric.target
      : null;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="outline">{branch.name}</Badge>
          <Badge variant="default">
            <Check className="h-3 w-3 mr-1" />
            COMPLETED
          </Badge>
        </div>
        <h2 className="text-2xl font-bold">Results</h2>
        <p className="text-muted-foreground">
          Best run: Run #{bestRun.run_number}
        </p>
      </div>

      {/* Primary Metric Highlight */}
      {primaryMetric && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Primary Metric
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-3xl font-bold">
                  {(primaryMetric.value * 100).toFixed(1)}%
                </p>
                <p className="text-sm text-muted-foreground">
                  {primaryMetric.name}
                  {primaryMetric.target && ` (target: ${(primaryMetric.target * 100).toFixed(1)}%)`}
                </p>
              </div>
              {comparison && comparison.diff[primaryMetric.name] && (
                <div className="text-right">
                  <div className={`flex items-center gap-1 ${getDiffColor(comparison.diff[primaryMetric.name])}`}>
                    {getDiffIcon(comparison.diff[primaryMetric.name])}
                    <span className="text-xl font-semibold">
                      {comparison.diff[primaryMetric.name]}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">vs baseline</p>
                </div>
              )}
            </div>
            {hypothesisVerified !== null && (
              <Badge
                variant={hypothesisVerified ? 'default' : 'destructive'}
                className="mt-4"
              >
                {hypothesisVerified ? (
                  <>
                    <Check className="h-3 w-3 mr-1" />
                    Hypothesis Verified
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    Below Target
                  </>
                )}
              </Badge>
            )}
          </CardContent>
        </Card>
      )}

      {/* All Metrics Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Metrics Comparison</CardTitle>
          <CardDescription>
            Comparison with current baseline
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-4 text-sm font-medium text-muted-foreground pb-2 border-b">
              <div>Metric</div>
              <div className="text-right">Baseline</div>
              <div className="text-right">This Run</div>
              <div className="text-right">Diff</div>
            </div>
            {bestRun.metrics.map((metric) => {
              const baselineMetric = comparison?.baseline_metrics.find(
                (m) => m.name === metric.name
              );
              const diff = comparison?.diff[metric.name];

              return (
                <div
                  key={metric.name}
                  className="grid grid-cols-4 gap-4 text-sm items-center"
                >
                  <div className="flex items-center gap-2">
                    {metric.is_primary && (
                      <Crown className="h-3 w-3 text-yellow-500" />
                    )}
                    <span className="font-medium">{metric.name}</span>
                  </div>
                  <div className="text-right text-muted-foreground">
                    {baselineMetric
                      ? `${(baselineMetric.value * 100).toFixed(1)}%`
                      : '-'}
                  </div>
                  <div className="text-right font-medium">
                    {(metric.value * 100).toFixed(1)}%
                  </div>
                  <div className={`text-right flex items-center justify-end gap-1 ${diff ? getDiffColor(diff) : ''}`}>
                    {diff ? (
                      <>
                        {getDiffIcon(diff)}
                        <span>{diff}</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Hypothesis */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Conclusion</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            <span className="font-medium">Hypothesis:</span> {branch.hypothesis}
          </p>
          {hypothesisVerified !== null && (
            <p className={`text-sm mt-2 ${hypothesisVerified ? 'text-green-600' : 'text-yellow-600'}`}>
              {hypothesisVerified
                ? 'The experiment results support the hypothesis. Consider promoting to baseline.'
                : 'The experiment did not meet the target. Consider adjusting variables and running again.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Promote to Baseline */}
      {!branch.is_baseline && comparison && (
        <Card className="border-green-500/50 bg-green-500/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Crown className="h-5 w-5 text-yellow-500" />
              Promote to Baseline
            </CardTitle>
            <CardDescription>
              This experiment outperforms the current baseline.
              Promote it to make it the new baseline.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm">
              <p className="font-medium mb-2">Changes to apply:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                {branch.variables.map((v) => (
                  <li key={v.name}>
                    <code>{v.name}</code>: {JSON.stringify(v.value)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-3">
              <Button onClick={handlePromote} disabled={isPromoting}>
                {isPromoting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Promoting...
                  </>
                ) : (
                  <>
                    <Crown className="h-4 w-4 mr-2" />
                    Promote to Baseline
                  </>
                )}
              </Button>
              <Button variant="outline">
                Save Results Only
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Run History */}
      {runs.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Run History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {runs
                .slice()
                .reverse()
                .map((run) => {
                  const primary = run.metrics.find((m) => m.is_primary);
                  const isBest = run.id === bestRun.id;

                  return (
                    <button
                      key={run.id}
                      className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors ${
                        isBest ? 'bg-primary/10 border border-primary/20' : 'bg-muted hover:bg-muted/80'
                      }`}
                      onClick={() => onRunSelect(run)}
                    >
                      <div className="flex items-center gap-3">
                        {isBest && <Crown className="h-4 w-4 text-yellow-500" />}
                        <Badge
                          variant={
                            run.status === 'completed'
                              ? 'default'
                              : run.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                          }
                        >
                          {run.status}
                        </Badge>
                        <span className="text-sm font-medium">
                          Run #{run.run_number}
                        </span>
                      </div>
                      {primary && (
                        <span className="text-sm text-muted-foreground">
                          {primary.name}: {(primary.value * 100).toFixed(1)}%
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
