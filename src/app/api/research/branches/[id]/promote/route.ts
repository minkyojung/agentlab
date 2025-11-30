import { NextRequest, NextResponse } from 'next/server';
import {
  getBranchById,
  getBaselineBranch,
  promoteBranchToBaseline,
} from '@/lib/repositories/branches';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const branch = await getBranchById(id);

    if (!branch) {
      return NextResponse.json(
        { error: 'Branch not found' },
        { status: 404 }
      );
    }

    // Get current baseline before promotion
    const previousBaseline = await getBaselineBranch(branch.tree_id);

    // Promote to baseline
    const newBaseline = await promoteBranchToBaseline(id, branch.tree_id);

    if (!newBaseline) {
      return NextResponse.json(
        { error: 'Failed to promote branch' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      new_baseline: newBaseline,
      previous_baseline: previousBaseline,
    });
  } catch (error) {
    console.error('Failed to promote branch:', error);
    return NextResponse.json(
      { error: 'Failed to promote branch' },
      { status: 500 }
    );
  }
}
