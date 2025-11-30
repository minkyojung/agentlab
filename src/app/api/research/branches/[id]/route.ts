import { NextRequest, NextResponse } from 'next/server';
import {
  getBranchById,
  updateBranch,
  deleteBranch,
  promoteBranchToBaseline,
  getBaselineBranch,
} from '@/lib/repositories/branches';
import { getRunsByBranchId } from '@/lib/repositories/runs';
import { UpdateBranchRequest } from '@/types/research';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const branch = await getBranchById(id);

    if (!branch) {
      return NextResponse.json(
        { error: 'Branch not found' },
        { status: 404 }
      );
    }

    const runs = await getRunsByBranchId(id);

    return NextResponse.json({ branch, runs });
  } catch (error) {
    console.error('Failed to get branch:', error);
    return NextResponse.json(
      { error: 'Failed to get branch' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as UpdateBranchRequest;

    const branch = await updateBranch(id, body);

    if (!branch) {
      return NextResponse.json(
        { error: 'Branch not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ branch });
  } catch (error) {
    console.error('Failed to update branch:', error);
    return NextResponse.json(
      { error: 'Failed to update branch' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const deleted = await deleteBranch(id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Branch not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete branch:', error);
    return NextResponse.json(
      { error: 'Failed to delete branch' },
      { status: 500 }
    );
  }
}
