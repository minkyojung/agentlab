import { NextRequest, NextResponse } from 'next/server';
import { getRunById, deleteRun } from '@/lib/repositories/runs';
import { getBranchById, getBaselineBranch } from '@/lib/repositories/branches';
import { getBestRunByBranchId } from '@/lib/repositories/runs';
import { Metric } from '@/types/research';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const run = await getRunById(id);

    if (!run) {
      return NextResponse.json(
        { error: 'Run not found' },
        { status: 404 }
      );
    }

    // Get comparison with baseline if completed
    let comparison = null;
    if (run.status === 'completed' && run.metrics.length > 0) {
      const branch = await getBranchById(run.branch_id);
      if (branch) {
        const baseline = await getBaselineBranch(branch.tree_id);
        if (baseline && baseline.id !== branch.id) {
          const baselineRun = await getBestRunByBranchId(baseline.id);
          if (baselineRun && baselineRun.metrics.length > 0) {
            comparison = {
              baseline_metrics: baselineRun.metrics,
              diff: calculateDiff(baselineRun.metrics, run.metrics),
            };
          }
        }
      }
    }

    return NextResponse.json({ run, comparison });
  } catch (error) {
    console.error('Failed to get run:', error);
    return NextResponse.json(
      { error: 'Failed to get run' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const deleted = await deleteRun(id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Run not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete run:', error);
    return NextResponse.json(
      { error: 'Failed to delete run' },
      { status: 500 }
    );
  }
}

function calculateDiff(
  baselineMetrics: Metric[],
  currentMetrics: Metric[]
): Record<string, string> {
  const diff: Record<string, string> = {};

  for (const current of currentMetrics) {
    const baseline = baselineMetrics.find((m) => m.name === current.name);
    if (baseline) {
      const change = ((current.value - baseline.value) / baseline.value) * 100;
      const sign = change >= 0 ? '+' : '';
      diff[current.name] = `${sign}${change.toFixed(1)}%`;
    }
  }

  return diff;
}
