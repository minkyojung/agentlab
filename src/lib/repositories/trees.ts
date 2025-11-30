import { query, queryOne } from '@/lib/db';
import { ResearchTree, CreateTreeRequest } from '@/types/research';

interface TreeRow {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

function mapRowToTree(row: TreeRow): ResearchTree {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    created_at: new Date(row.created_at),
    updated_at: new Date(row.updated_at),
  };
}

export async function getAllTrees(): Promise<ResearchTree[]> {
  const rows = await query<TreeRow>(
    'SELECT * FROM research_trees ORDER BY updated_at DESC'
  );
  return rows.map(mapRowToTree);
}

export async function getTreeById(id: string): Promise<ResearchTree | null> {
  const row = await queryOne<TreeRow>(
    'SELECT * FROM research_trees WHERE id = $1',
    [id]
  );
  return row ? mapRowToTree(row) : null;
}

export async function createTree(data: CreateTreeRequest): Promise<ResearchTree> {
  const row = await queryOne<TreeRow>(
    `INSERT INTO research_trees (name, description)
     VALUES ($1, $2)
     RETURNING *`,
    [data.name, data.description ?? null]
  );
  if (!row) throw new Error('Failed to create tree');
  return mapRowToTree(row);
}

export async function updateTree(
  id: string,
  data: Partial<CreateTreeRequest>
): Promise<ResearchTree | null> {
  const updates: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (data.name !== undefined) {
    updates.push(`name = $${paramIndex++}`);
    values.push(data.name);
  }
  if (data.description !== undefined) {
    updates.push(`description = $${paramIndex++}`);
    values.push(data.description);
  }

  if (updates.length === 0) {
    return getTreeById(id);
  }

  values.push(id);
  const row = await queryOne<TreeRow>(
    `UPDATE research_trees SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
    values
  );
  return row ? mapRowToTree(row) : null;
}

export async function deleteTree(id: string): Promise<boolean> {
  const result = await query(
    'DELETE FROM research_trees WHERE id = $1 RETURNING id',
    [id]
  );
  return result.length > 0;
}
