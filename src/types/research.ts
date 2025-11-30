// ===== Core Entities =====

export interface ResearchTree {
  id: string;
  name: string;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface Branch {
  id: string;
  tree_id: string;
  name: string;
  parent_branch_id: string | null;
  is_baseline: boolean;
  status: BranchStatus;

  // Research Context
  hypothesis: string;
  intent: string;
  context_sources: ContextSource[];

  // Configuration (domain-agnostic)
  variables: Variable[];

  // Execution steps
  execution_steps: string[];

  created_at: Date;
  updated_at: Date;
}

export interface Run {
  id: string;
  branch_id: string;
  run_number: number;

  // Execution
  status: RunStatus;
  started_at?: Date;
  completed_at?: Date;
  duration_ms?: number;

  // Steps
  steps: ExecutionStep[];

  // Results (domain-agnostic)
  metrics: Metric[];

  // Overrides for this run
  variable_overrides?: Variable[];

  // Agent execution log for detailed view
  agent_log: AgentLogEntry[];

  created_at: Date;
}

// ===== Domain-Agnostic Schema =====

export interface Variable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  value: unknown;
  description?: string;
  source?: 'user' | 'inherited' | 'suggested';
}

export interface Metric {
  name: string;
  value: number;
  unit?: string;
  target?: number;
  is_primary?: boolean;
}

export interface ContextSource {
  id: string;
  type: 'paper' | 'experiment' | 'csv' | 'url' | 'code' | 'text';
  name: string;
  content?: string;
  summary?: string;
  insights?: string[];
  reference_id?: string;
  uploaded_at: Date;
}

// ===== Execution =====

export interface ExecutionStep {
  order: number;
  description: string;
  status: StepStatus;
  output?: string;
  started_at?: Date;
  completed_at?: Date;
}

export interface Artifact {
  id: string;
  run_id: string;
  type: 'log' | 'report' | 'chart' | 'data' | 'code';
  name: string;
  path?: string;
  content?: string | object;
  created_at: Date;
}

// ===== Agent Log (for detail panel) =====

export type AgentLogEntry =
  | AgentThinkingLog
  | AgentToolCallLog
  | AgentToolResultLog
  | AgentMessageLog
  | AgentErrorLog;

export interface AgentThinkingLog {
  type: 'thinking';
  timestamp: Date;
  content: string;
}

export interface AgentToolCallLog {
  type: 'tool_call';
  timestamp: Date;
  tool_name: string;
  tool_input: Record<string, unknown>;
}

export interface AgentToolResultLog {
  type: 'tool_result';
  timestamp: Date;
  tool_name: string;
  result: string;
  is_error?: boolean;
}

export interface AgentMessageLog {
  type: 'message';
  timestamp: Date;
  content: string;
}

export interface AgentErrorLog {
  type: 'error';
  timestamp: Date;
  error: string;
}

// ===== Enums =====

export type BranchStatus = 'draft' | 'approved' | 'running' | 'completed' | 'failed' | 'archived';
export type RunStatus = 'pending' | 'running' | 'completed' | 'failed';
export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';

// ===== API Types =====

export interface CreateTreeRequest {
  name: string;
  description?: string;
}

export interface CreateBranchRequest {
  tree_id: string;
  name: string;
  parent_branch_id?: string;
  hypothesis?: string;
  intent?: string;
  context_sources?: ContextSource[];
  variables?: Variable[];
  execution_steps?: string[];
}

export interface UpdateBranchRequest {
  status?: BranchStatus;
  hypothesis?: string;
  intent?: string;
  variables?: Variable[];
  execution_steps?: string[];
  is_baseline?: boolean;
}

export interface AnalyzeContextRequest {
  sources: ContextSource[];
  intent: string;
  parent_branch_id?: string;
}

export interface AnalyzeContextResponse {
  analysis: {
    paper_insights: string[];
    experiment_learnings: string[];
    data_characteristics: string[];
  };
  suggested_plan: {
    hypothesis: string;
    variables: Variable[];
    metrics: string[];
    execution_steps: string[];
  };
}

export interface CreateRunRequest {
  variable_overrides?: Variable[];
}

// ===== SSE Event Types =====

export type SSEEvent =
  | { type: 'step_start'; step: number; description: string }
  | { type: 'output'; content: string }
  | { type: 'step_complete'; step: number; output: string }
  | { type: 'metrics'; metrics: Metric[] }
  | { type: 'agent_log'; entry: AgentLogEntry }
  | { type: 'complete'; run: Run }
  | { type: 'error'; message: string };

// ===== UI State Types =====

export type Phase = 'input' | 'plan' | 'execute' | 'result';

export interface ResearchState {
  currentPhase: Phase;
  selectedTree: ResearchTree | null;
  selectedBranch: Branch | null;
  selectedRun: Run | null;
  isAgentPanelOpen: boolean;
}
