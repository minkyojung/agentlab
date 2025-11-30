'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ResearchTree, Branch, Run, BranchStatus, RunStatus } from '@/types/research';
import {
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  Star,
  Plus,
  FolderTree,
  GitBranch,
  Play,
  Check,
  X,
  Loader2,
  Archive,
} from 'lucide-react';

interface BranchTreeProps {
  trees: ResearchTree[];
  branches: Branch[];
  runs: Run[];
  selectedTree: ResearchTree | null;
  selectedBranch: Branch | null;
  selectedRun: Run | null;
  onTreeSelect: (tree: ResearchTree) => void;
  onTreeCreate: (name: string, description?: string) => Promise<void>;
  onBranchSelect: (branch: Branch) => void;
  onBranchCreate: (name: string) => void;
  onRunSelect: (run: Run) => void;
}

export function BranchTree({
  trees,
  branches,
  runs,
  selectedTree,
  selectedBranch,
  selectedRun,
  onTreeSelect,
  onTreeCreate,
  onBranchSelect,
  onBranchCreate,
  onRunSelect,
}: BranchTreeProps) {
  const [expandedTrees, setExpandedTrees] = useState<Set<string>>(new Set());
  const [expandedBranches, setExpandedBranches] = useState<Set<string>>(new Set());
  const [isCreatingTree, setIsCreatingTree] = useState(false);
  const [isCreatingBranch, setIsCreatingBranch] = useState(false);
  const [newTreeName, setNewTreeName] = useState('');
  const [newBranchName, setNewBranchName] = useState('');

  const toggleTree = (treeId: string) => {
    const newExpanded = new Set(expandedTrees);
    if (newExpanded.has(treeId)) {
      newExpanded.delete(treeId);
    } else {
      newExpanded.add(treeId);
    }
    setExpandedTrees(newExpanded);
  };

  const toggleBranch = (branchId: string) => {
    const newExpanded = new Set(expandedBranches);
    if (newExpanded.has(branchId)) {
      newExpanded.delete(branchId);
    } else {
      newExpanded.add(branchId);
    }
    setExpandedBranches(newExpanded);
  };

  const handleCreateTree = async () => {
    if (!newTreeName.trim()) return;
    await onTreeCreate(newTreeName.trim());
    setNewTreeName('');
    setIsCreatingTree(false);
  };

  const handleCreateBranch = () => {
    if (!newBranchName.trim()) return;
    onBranchCreate(newBranchName.trim());
    setNewBranchName('');
    setIsCreatingBranch(false);
  };

  const getStatusIcon = (status: BranchStatus) => {
    switch (status) {
      case 'draft':
        return <Circle className="h-3 w-3 text-muted-foreground" />;
      case 'approved':
        return <CircleDot className="h-3 w-3 text-blue-500" />;
      case 'running':
        return <Loader2 className="h-3 w-3 text-yellow-500 animate-spin" />;
      case 'completed':
        return <Check className="h-3 w-3 text-green-500" />;
      case 'failed':
        return <X className="h-3 w-3 text-red-500" />;
      case 'archived':
        return <Archive className="h-3 w-3 text-muted-foreground" />;
      default:
        return <Circle className="h-3 w-3" />;
    }
  };

  const getRunStatusIcon = (status: RunStatus) => {
    switch (status) {
      case 'pending':
        return <Circle className="h-2.5 w-2.5 text-muted-foreground" />;
      case 'running':
        return <Loader2 className="h-2.5 w-2.5 text-yellow-500 animate-spin" />;
      case 'completed':
        return <Check className="h-2.5 w-2.5 text-green-500" />;
      case 'failed':
        return <X className="h-2.5 w-2.5 text-red-500" />;
      default:
        return <Circle className="h-2.5 w-2.5" />;
    }
  };

  const getPrimaryMetric = (run: Run) => {
    const primary = run.metrics.find(m => m.is_primary);
    if (primary) {
      return `${primary.name}=${(primary.value * 100).toFixed(1)}%`;
    }
    return null;
  };

  const getBestRunForBranch = (branchId: string) => {
    const branchRuns = runs.filter(r => r.branch_id === branchId && r.status === 'completed');
    if (branchRuns.length === 0) return null;

    return branchRuns.reduce((best, run) => {
      const bestPrimary = best.metrics.find(m => m.is_primary)?.value ?? 0;
      const runPrimary = run.metrics.find(m => m.is_primary)?.value ?? 0;
      return runPrimary > bestPrimary ? run : best;
    }, branchRuns[0]);
  };

  // Filter branches for selected tree
  const treeBranches = selectedTree
    ? branches.filter(b => b.tree_id === selectedTree.id)
    : [];

  // Group branches: baseline first, then experiments
  const baseline = treeBranches.find(b => b.is_baseline);
  const experiments = treeBranches.filter(b => !b.is_baseline);

  return (
    <div className="h-full flex flex-col border-r bg-muted/30">
      {/* Header */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <FolderTree className="h-4 w-4" />
            Research Trees
          </h2>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setIsCreatingTree(true)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {isCreatingTree && (
          <div className="flex gap-2 mt-2">
            <Input
              placeholder="Tree name..."
              value={newTreeName}
              onChange={(e) => setNewTreeName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateTree()}
              className="h-7 text-sm"
              autoFocus
            />
            <Button size="sm" className="h-7" onClick={handleCreateTree}>
              Add
            </Button>
          </div>
        )}
      </div>

      {/* Tree List */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {trees.map((tree) => (
            <div key={tree.id} className="mb-1">
              <button
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm hover:bg-muted transition-colors ${
                  selectedTree?.id === tree.id ? 'bg-muted' : ''
                }`}
                onClick={() => {
                  onTreeSelect(tree);
                  toggleTree(tree.id);
                }}
              >
                {expandedTrees.has(tree.id) ? (
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                )}
                <FolderTree className="h-3.5 w-3.5" />
                <span className="truncate">{tree.name}</span>
              </button>

              {/* Branches under tree */}
              {expandedTrees.has(tree.id) && selectedTree?.id === tree.id && (
                <div className="ml-4 mt-1 border-l pl-2">
                  {/* Baseline Branch */}
                  {baseline && (
                    <BranchItem
                      branch={baseline}
                      isSelected={selectedBranch?.id === baseline.id}
                      isExpanded={expandedBranches.has(baseline.id)}
                      runs={runs.filter(r => r.branch_id === baseline.id)}
                      selectedRun={selectedRun}
                      bestRun={getBestRunForBranch(baseline.id)}
                      onSelect={onBranchSelect}
                      onToggle={() => toggleBranch(baseline.id)}
                      onRunSelect={onRunSelect}
                      getStatusIcon={getStatusIcon}
                      getRunStatusIcon={getRunStatusIcon}
                      getPrimaryMetric={getPrimaryMetric}
                    />
                  )}

                  {/* Experiment Branches */}
                  {experiments.map((branch) => (
                    <BranchItem
                      key={branch.id}
                      branch={branch}
                      isSelected={selectedBranch?.id === branch.id}
                      isExpanded={expandedBranches.has(branch.id)}
                      runs={runs.filter(r => r.branch_id === branch.id)}
                      selectedRun={selectedRun}
                      bestRun={getBestRunForBranch(branch.id)}
                      onSelect={onBranchSelect}
                      onToggle={() => toggleBranch(branch.id)}
                      onRunSelect={onRunSelect}
                      getStatusIcon={getStatusIcon}
                      getRunStatusIcon={getRunStatusIcon}
                      getPrimaryMetric={getPrimaryMetric}
                    />
                  ))}

                  {/* Create Branch Button */}
                  {isCreatingBranch ? (
                    <div className="flex gap-2 mt-2 pr-2">
                      <Input
                        placeholder="Branch name..."
                        value={newBranchName}
                        onChange={(e) => setNewBranchName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCreateBranch()}
                        className="h-6 text-xs"
                        autoFocus
                      />
                      <Button size="sm" className="h-6 text-xs px-2" onClick={handleCreateBranch}>
                        Add
                      </Button>
                    </div>
                  ) : (
                    <button
                      className="flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors mt-1"
                      onClick={() => setIsCreatingBranch(true)}
                    >
                      <Plus className="h-3 w-3" />
                      New branch
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          {trees.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-8">
              No research trees yet.
              <br />
              Create one to get started.
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

interface BranchItemProps {
  branch: Branch;
  isSelected: boolean;
  isExpanded: boolean;
  runs: Run[];
  selectedRun: Run | null;
  bestRun: Run | null;
  onSelect: (branch: Branch) => void;
  onToggle: () => void;
  onRunSelect: (run: Run) => void;
  getStatusIcon: (status: BranchStatus) => React.ReactNode;
  getRunStatusIcon: (status: RunStatus) => React.ReactNode;
  getPrimaryMetric: (run: Run) => string | null;
}

function BranchItem({
  branch,
  isSelected,
  isExpanded,
  runs,
  selectedRun,
  bestRun,
  onSelect,
  onToggle,
  onRunSelect,
  getStatusIcon,
  getRunStatusIcon,
  getPrimaryMetric,
}: BranchItemProps) {
  return (
    <div className="mb-0.5">
      <button
        className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-xs hover:bg-muted transition-colors ${
          isSelected ? 'bg-muted' : ''
        }`}
        onClick={() => {
          onSelect(branch);
          if (runs.length > 0) onToggle();
        }}
      >
        {runs.length > 0 ? (
          isExpanded ? (
            <ChevronDown className="h-2.5 w-2.5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-2.5 w-2.5 text-muted-foreground" />
          )
        ) : (
          <span className="w-2.5" />
        )}
        {getStatusIcon(branch.status)}
        <GitBranch className="h-3 w-3" />
        <span className="truncate flex-1 text-left">
          {branch.is_baseline ? 'main' : branch.name}
        </span>
        {branch.is_baseline && (
          <Badge variant="outline" className="h-4 text-[10px] px-1">
            baseline
          </Badge>
        )}
      </button>

      {/* Runs under branch */}
      {isExpanded && runs.length > 0 && (
        <div className="ml-5 border-l pl-2 mt-0.5">
          {runs.map((run) => (
            <button
              key={run.id}
              className={`w-full flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] hover:bg-muted transition-colors ${
                selectedRun?.id === run.id ? 'bg-muted' : ''
              }`}
              onClick={() => onRunSelect(run)}
            >
              {getRunStatusIcon(run.status)}
              <Play className="h-2.5 w-2.5" />
              <span className="truncate flex-1 text-left">
                Run #{run.run_number}
              </span>
              {getPrimaryMetric(run) && (
                <span className="text-muted-foreground">
                  {getPrimaryMetric(run)}
                </span>
              )}
              {bestRun?.id === run.id && (
                <Star className="h-2.5 w-2.5 text-yellow-500 fill-yellow-500" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
