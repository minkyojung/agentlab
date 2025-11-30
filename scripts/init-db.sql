-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Research Trees (top-level container)
CREATE TABLE research_trees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Branches (experiments)
CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID REFERENCES research_trees(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  parent_branch_id UUID REFERENCES branches(id),
  is_baseline BOOLEAN DEFAULT FALSE,
  status VARCHAR(50) DEFAULT 'draft',

  hypothesis TEXT,
  intent TEXT,
  context_sources JSONB DEFAULT '[]',
  variables JSONB DEFAULT '[]',
  execution_steps JSONB DEFAULT '[]',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(tree_id, name)
);

-- Runs (individual executions)
CREATE TABLE runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
  run_number INTEGER NOT NULL,

  status VARCHAR(50) DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  steps JSONB DEFAULT '[]',
  metrics JSONB DEFAULT '[]',
  variable_overrides JSONB,

  -- Agent execution log for detailed view
  agent_log JSONB DEFAULT '[]',

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(branch_id, run_number)
);

-- Artifacts (outputs from runs)
CREATE TABLE artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES runs(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  path VARCHAR(500),
  content JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Context embeddings (for semantic search)
CREATE TABLE context_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(50) NOT NULL,
  source_id UUID,
  content TEXT NOT NULL,
  embedding vector(1536),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_branches_tree ON branches(tree_id);
CREATE INDEX idx_branches_parent ON branches(parent_branch_id);
CREATE INDEX idx_branches_baseline ON branches(tree_id) WHERE is_baseline = TRUE;
CREATE INDEX idx_runs_branch ON runs(branch_id);
CREATE INDEX idx_runs_status ON runs(status);
CREATE INDEX idx_artifacts_run ON artifacts(run_id);
CREATE INDEX idx_context_embeddings ON context_embeddings USING ivfflat (embedding vector_cosine_ops);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_research_trees_updated_at
    BEFORE UPDATE ON research_trees
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_branches_updated_at
    BEFORE UPDATE ON branches
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
