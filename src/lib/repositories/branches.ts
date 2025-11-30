import { query, queryOne } from '@/lib/db';
import {
  Branch,
  BranchStatus,
  CreateBranchRequest,
  UpdateBranchRequest,
  ContextSource,
  Variable,
} from '@/types/research';

interface BranchRow {
  id: string;
  tree_id: string;
  name: string;
  parent_branch_id: string | null;
  is_baseline: boolean;
  status: BranchStatus;
  hypothesis: string | null;
  intent: string | null;
  context_sources: ContextSource[];
  variables: Variable[];
  execution_steps: string[];
  created_at: string;
  updated_at: string;
}

function mapRowToBranch(row: BranchRow): Branch {
  return {
    id: row.id,
    tree_id: row.tree_id,
    name: row.name,
    parent_branch_id: row.parent_branch_id,
    is_baseline: row.is_baseline,
    status: row.status,
    hypothesis: row.hypothesis ?? '',
    intent: row.intent ?? '',
    context_sources: row.context_sources ?? [],
    variables: row.variables ?? [],
    execution_steps: row.execution_steps ?? [],
    created_at: new Date(row.created_at),
    updated_at: new Date(row.updated_at),
  };
}

export async function getBranchesByTreeId(treeId: string): Promise<Branch[]> {
  const rows = await query<BranchRow>(
    `SELECT * FROM branches WHERE tree_id = $1 ORDER BY created_at ASC`,
    [treeId]
  );
  return rows.map(mapRowToBranch);
}

export async function getBranchById(id: string): Promise<Branch | null> {
  const row = await queryOne<BranchRow>(
    'SELECT * FROM branches WHERE id = $1',
    [id]
  );
  return row ? mapRowToBranch(row) : null;
}

export async function getBaselineBranch(treeId: string): Promise<Branch | null> {
  const row = await queryOne<BranchRow>(
    'SELECT * FROM branches WHERE tree_id = $1 AND is_baseline = TRUE',
    [treeId]
  );
  return row ? mapRowToBranch(row) : null;
}

export async function createBranch(data: CreateBranchRequest): Promise<Branch> {
  const row = await queryOne<BranchRow>(
    `INSERT INTO branches (
      tree_id, name, parent_branch_id, hypothesis, intent,
      context_sources, variables, execution_steps
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      data.tree_id,
      data.name,
      data.parent_branch_id ?? null,
      data.hypothesis ?? null,
      data.intent ?? null,
      JSON.stringify(data.context_sources ?? []),
      JSON.stringify(data.variables ?? []),
      JSON.stringify(data.execution_steps ?? []),
    ]
  );
  if (!row) throw new Error('Failed to create branch');
  return mapRowToBranch(row);
}

export async function updateBranch(
  id: string,
  data: UpdateBranchRequest
): Promise<Branch | null> {
  const updates: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (data.status !== undefined) {
    updates.push(`status = $${paramIndex++}`);
    values.push(data.status);
  }
  if (data.hypothesis !== undefined) {
    updates.push(`hypothesis = $${paramIndex++}`);
    values.push(data.hypothesis);
  }
  if (data.intent !== undefined) {
    updates.push(`intent = $${paramIndex++}`);
    values.push(data.intent);
  }
  if (data.variables !== undefined) {
    updates.push(`variables = $${paramIndex++}`);
    values.push(JSON.stringify(data.variables));
  }
  if (data.execution_steps !== undefined) {
    updates.push(`execution_steps = $${paramIndex++}`);
    values.push(JSON.stringify(data.execution_steps));
  }
  if (data.is_baseline !== undefined) {
    updates.push(`is_baseline = $${paramIndex++}`);
    values.push(data.is_baseline);
  }

  if (updates.length === 0) {
    return getBranchById(id);
  }

  values.push(id);
  const row = await queryOne<BranchRow>(
    `UPDATE branches SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
    values
  );
  return row ? mapRowToBranch(row) : null;
}

export async function deleteBranch(id: string): Promise<boolean> {
  const result = await query(
    'DELETE FROM branches WHERE id = $1 RETURNING id',
    [id]
  );
  return result.length > 0;
}

export async function promoteBranchToBaseline(
  branchId: string,
  treeId: string
): Promise<Branch | null> {
  // First, unset current baseline
  await query(
    'UPDATE branches SET is_baseline = FALSE WHERE tree_id = $1 AND is_baseline = TRUE',
    [treeId]
  );

  // Then, set new baseline
  const row = await queryOne<BranchRow>(
    'UPDATE branches SET is_baseline = TRUE WHERE id = $1 RETURNING *',
    [branchId]
  );

  return row ? mapRowToBranch(row) : null;
}
