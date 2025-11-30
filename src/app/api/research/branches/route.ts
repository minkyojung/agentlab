import { NextRequest, NextResponse } from 'next/server';
import { createBranch, getBranchesByTreeId } from '@/lib/repositories/branches';
import { CreateBranchRequest } from '@/types/research';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const treeId = searchParams.get('tree_id');

    if (!treeId) {
      return NextResponse.json(
        { error: 'tree_id is required' },
        { status: 400 }
      );
    }

    const branches = await getBranchesByTreeId(treeId);
    return NextResponse.json({ branches });
  } catch (error) {
    console.error('Failed to get branches:', error);
    return NextResponse.json(
      { error: 'Failed to get branches' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateBranchRequest;

    if (!body.tree_id || !body.name) {
      return NextResponse.json(
        { error: 'tree_id and name are required' },
        { status: 400 }
      );
    }

    const branch = await createBranch(body);
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    console.error('Failed to create branch:', error);
    return NextResponse.json(
      { error: 'Failed to create branch' },
      { status: 500 }
    );
  }
}
