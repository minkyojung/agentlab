import { query, queryOne } from '@/lib/db';
import {
  Run,
  RunStatus,
  CreateRunRequest,
  ExecutionStep,
  Metric,
  Variable,
  AgentLogEntry,
} from '@/types/research';

interface RunRow {
  id: string;
  branch_id: string;
  run_number: number;
  status: RunStatus;
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  steps: ExecutionStep[];
  metrics: Metric[];
  variable_overrides: Variable[] | null;
  agent_log: AgentLogEntry[];
  created_at: string;
}

function mapRowToRun(row: RunRow): Run {
  return {
    id: row.id,
    branch_id: row.branch_id,
    run_number: row.run_number,
    status: row.status,
    started_at: row.started_at ? new Date(row.started_at) : undefined,
    completed_at: row.completed_at ? new Date(row.completed_at) : undefined,
    duration_ms: row.duration_ms ?? undefined,
    steps: row.steps ?? [],
    metrics: row.metrics ?? [],
    variable_overrides: row.variable_overrides ?? undefined,
    agent_log: row.agent_log ?? [],
    created_at: new Date(row.created_at),
  };
}

export async function getRunsByBranchId(branchId: string): Promise<Run[]> {
  const rows = await query<RunRow>(
    `SELECT * FROM runs WHERE branch_id = $1 ORDER BY run_number ASC`,
    [branchId]
  );
  return rows.map(mapRowToRun);
}

export async function getRunById(id: string): Promise<Run | null> {
  const row = await queryOne<RunRow>(
    'SELECT * FROM runs WHERE id = $1',
    [id]
  );
  return row ? mapRowToRun(row) : null;
}

export async function getLatestRunByBranchId(branchId: string): Promise<Run | null> {
  const row = await queryOne<RunRow>(
    `SELECT * FROM runs WHERE branch_id = $1 ORDER BY run_number DESC LIMIT 1`,
    [branchId]
  );
  return row ? mapRowToRun(row) : null;
}

export async function getBestRunByBranchId(branchId: string): Promise<Run | null> {
  // Get the run with the highest primary metric value
  const row = await queryOne<RunRow>(
    `SELECT * FROM runs
     WHERE branch_id = $1 AND status = 'completed'
     ORDER BY (
       SELECT (m->>'value')::float
       FROM jsonb_array_elements(metrics) m
       WHERE m->>'is_primary' = 'true'
       LIMIT 1
     ) DESC NULLS LAST
     LIMIT 1`,
    [branchId]
  );
  return row ? mapRowToRun(row) : null;
}

export async function createRun(
  branchId: string,
  data?: CreateRunRequest
): Promise<Run> {
  // Get next run number
  const lastRun = await getLatestRunByBranchId(branchId);
  const runNumber = (lastRun?.run_number ?? 0) + 1;

  const row = await queryOne<RunRow>(
    `INSERT INTO runs (branch_id, run_number, variable_overrides)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [
      branchId,
      runNumber,
      data?.variable_overrides ? JSON.stringify(data.variable_overrides) : null,
    ]
  );
  if (!row) throw new Error('Failed to create run');
  return mapRowToRun(row);
}

export async function updateRunStatus(
  id: string,
  status: RunStatus,
  additionalData?: {
    started_at?: Date;
    completed_at?: Date;
    duration_ms?: number;
  }
): Promise<Run | null> {
  const updates: string[] = ['status = $2'];
  const values: unknown[] = [id, status];
  let paramIndex = 3;

  if (additionalData?.started_at) {
    updates.push(`started_at = $${paramIndex++}`);
    values.push(additionalData.started_at.toISOString());
  }
  if (additionalData?.completed_at) {
    updates.push(`completed_at = $${paramIndex++}`);
    values.push(additionalData.completed_at.toISOString());
  }
  if (additionalData?.duration_ms !== undefined) {
    updates.push(`duration_ms = $${paramIndex++}`);
    values.push(additionalData.duration_ms);
  }

  const row = await queryOne<RunRow>(
    `UPDATE runs SET ${updates.join(', ')} WHERE id = $1 RETURNING *`,
    values
  );
  return row ? mapRowToRun(row) : null;
}

export async function updateRunSteps(
  id: string,
  steps: ExecutionStep[]
): Promise<Run | null> {
  const row = await queryOne<RunRow>(
    `UPDATE runs SET steps = $2 WHERE id = $1 RETURNING *`,
    [id, JSON.stringify(steps)]
  );
  return row ? mapRowToRun(row) : null;
}

export async function updateRunMetrics(
  id: string,
  metrics: Metric[]
): Promise<Run | null> {
  const row = await queryOne<RunRow>(
    `UPDATE runs SET metrics = $2 WHERE id = $1 RETURNING *`,
    [id, JSON.stringify(metrics)]
  );
  return row ? mapRowToRun(row) : null;
}

export async function appendAgentLog(
  id: string,
  entry: AgentLogEntry
): Promise<Run | null> {
  const row = await queryOne<RunRow>(
    `UPDATE runs SET agent_log = agent_log || $2::jsonb WHERE id = $1 RETURNING *`,
    [id, JSON.stringify(entry)]
  );
  return row ? mapRowToRun(row) : null;
}

export async function deleteRun(id: string): Promise<boolean> {
  const result = await query(
    'DELETE FROM runs WHERE id = $1 RETURNING id',
    [id]
  );
  return result.length > 0;
}
