import { NextRequest, NextResponse } from 'next/server';
import { getTreeById, updateTree, deleteTree } from '@/lib/repositories/trees';
import { getBranchesByTreeId, getBaselineBranch } from '@/lib/repositories/branches';
import { CreateTreeRequest } from '@/types/research';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tree = await getTreeById(id);

    if (!tree) {
      return NextResponse.json(
        { error: 'Tree not found' },
        { status: 404 }
      );
    }

    const branches = await getBranchesByTreeId(id);
    const baseline = await getBaselineBranch(id);

    return NextResponse.json({ tree, branches, baseline });
  } catch (error) {
    console.error('Failed to get tree:', error);
    return NextResponse.json(
      { error: 'Failed to get tree' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<CreateTreeRequest>;

    const tree = await updateTree(id, body);

    if (!tree) {
      return NextResponse.json(
        { error: 'Tree not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ tree });
  } catch (error) {
    console.error('Failed to update tree:', error);
    return NextResponse.json(
      { error: 'Failed to update tree' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const deleted = await deleteTree(id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Tree not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete tree:', error);
    return NextResponse.json(
      { error: 'Failed to delete tree' },
      { status: 500 }
    );
  }
}
