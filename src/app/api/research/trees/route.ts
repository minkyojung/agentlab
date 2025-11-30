import { NextRequest, NextResponse } from 'next/server';
import { getAllTrees, createTree } from '@/lib/repositories/trees';
import { CreateTreeRequest } from '@/types/research';

export async function GET() {
  try {
    const trees = await getAllTrees();
    return NextResponse.json({ trees, total: trees.length });
  } catch (error) {
    console.error('Failed to get trees:', error);
    return NextResponse.json(
      { error: 'Failed to get trees' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateTreeRequest;

    if (!body.name) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const tree = await createTree(body);
    return NextResponse.json({ tree }, { status: 201 });
  } catch (error) {
    console.error('Failed to create tree:', error);
    return NextResponse.json(
      { error: 'Failed to create tree' },
      { status: 500 }
    );
  }
}
