import { NextRequest, NextResponse } from 'next/server';
import { getBranchById } from '@/lib/repositories/branches';
import { getRunsByBranchId, createRun } from '@/lib/repositories/runs';
import { CreateRunRequest } from '@/types/research';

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
    return NextResponse.json({ runs });
  } catch (error) {
    console.error('Failed to get runs:', error);
    return NextResponse.json(
      { error: 'Failed to get runs' },
      { status: 500 }
    );
  }
}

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

    const body = (await request.json()) as CreateRunRequest;
    const run = await createRun(id, body);

    // Return the run with a stream URL for SSE
    return NextResponse.json(
      {
        run,
        stream_url: `/api/research/runs/${run.id}/stream`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create run:', error);
    return NextResponse.json(
      { error: 'Failed to create run' },
      { status: 500 }
    );
  }
}
