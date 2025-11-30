'use client';

import { ResearchTree, Branch, Run, Phase } from '@/types/research';
import { InputPhase } from './InputPhase';
import { PlanPhase } from './PlanPhase';
import { ExecutePhase } from './ExecutePhase';
import { ResultPhase } from './ResultPhase';
import { EmptyState } from './EmptyState';

interface MainContentProps {
  tree: ResearchTree | null;
  branch: Branch | null;
  runs: Run[];
  currentPhase: Phase;
  onPhaseChange: (phase: Phase) => void;
  onBranchUpdate: (updates: Partial<Branch>) => Promise<void>;
  onRunCreate: () => Promise<Run | null>;
  onRunSelect: (run: Run) => void;
  refreshBranches: () => Promise<void>;
}

export function MainContent({
  tree,
  branch,
  runs,
  currentPhase,
  onPhaseChange,
  onBranchUpdate,
  onRunCreate,
  onRunSelect,
  refreshBranches,
}: MainContentProps) {
  // Show empty state if no tree or branch selected
  if (!tree) {
    return <EmptyState type="tree" />;
  }

  if (!branch) {
    return <EmptyState type="branch" treeName={tree.name} />;
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Phase indicator */}
      <div className="border-b px-6 py-3">
        <div className="flex items-center gap-2">
          <PhaseIndicator
            phase="input"
            currentPhase={currentPhase}
            label="1. Input"
            onClick={() => onPhaseChange('input')}
          />
          <div className="h-px w-8 bg-border" />
          <PhaseIndicator
            phase="plan"
            currentPhase={currentPhase}
            label="2. Plan"
            onClick={() => onPhaseChange('plan')}
            disabled={branch.status === 'draft' && !branch.hypothesis}
          />
          <div className="h-px w-8 bg-border" />
          <PhaseIndicator
            phase="execute"
            currentPhase={currentPhase}
            label="3. Execute"
            onClick={() => onPhaseChange('execute')}
            disabled={branch.status !== 'approved' && branch.status !== 'running' && branch.status !== 'completed'}
          />
          <div className="h-px w-8 bg-border" />
          <PhaseIndicator
            phase="result"
            currentPhase={currentPhase}
            label="4. Result"
            onClick={() => onPhaseChange('result')}
            disabled={branch.status !== 'completed' && branch.status !== 'failed'}
          />
        </div>
      </div>

      {/* Phase content */}
      <div className="flex-1 overflow-auto">
        {currentPhase === 'input' && (
          <InputPhase
            branch={branch}
            onBranchUpdate={onBranchUpdate}
            onProceed={() => onPhaseChange('plan')}
          />
        )}
        {currentPhase === 'plan' && (
          <PlanPhase
            branch={branch}
            onBranchUpdate={onBranchUpdate}
            onApprove={async () => {
              await onBranchUpdate({ status: 'approved' });
              onPhaseChange('execute');
            }}
            onBack={() => onPhaseChange('input')}
          />
        )}
        {currentPhase === 'execute' && (
          <ExecutePhase
            branch={branch}
            runs={runs}
            onRunCreate={onRunCreate}
            onRunSelect={onRunSelect}
            onComplete={() => onPhaseChange('result')}
          />
        )}
        {currentPhase === 'result' && (
          <ResultPhase
            branch={branch}
            runs={runs}
            onRunSelect={onRunSelect}
            onPromote={async () => {
              await fetch(`/api/research/branches/${branch.id}/promote`, {
                method: 'POST',
              });
              await refreshBranches();
            }}
          />
        )}
      </div>
    </div>
  );
}

interface PhaseIndicatorProps {
  phase: Phase;
  currentPhase: Phase;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

function PhaseIndicator({ phase, currentPhase, label, onClick, disabled }: PhaseIndicatorProps) {
  const isActive = phase === currentPhase;
  const isPast = getPhaseOrder(phase) < getPhaseOrder(currentPhase);

  return (
    <button
      className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
        isActive
          ? 'bg-primary text-primary-foreground'
          : isPast
          ? 'bg-muted text-foreground hover:bg-muted/80'
          : disabled
          ? 'text-muted-foreground cursor-not-allowed'
          : 'text-muted-foreground hover:text-foreground'
      }`}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
}

function getPhaseOrder(phase: Phase): number {
  const order: Record<Phase, number> = {
    input: 0,
    plan: 1,
    execute: 2,
    result: 3,
  };
  return order[phase];
}
