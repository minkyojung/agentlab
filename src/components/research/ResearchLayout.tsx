'use client';

import { useState } from 'react';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';
import { BranchTree } from './BranchTree';
import { MainContent } from './MainContent';
import { AgentDetailPanel } from './AgentDetailPanel';
import { ResearchTree, Branch, Run, Phase } from '@/types/research';

interface ResearchLayoutProps {
  trees: ResearchTree[];
  onTreeCreate: (name: string, description?: string) => Promise<void>;
}

export function ResearchLayout({ trees, onTreeCreate }: ResearchLayoutProps) {
  const [selectedTree, setSelectedTree] = useState<ResearchTree | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedRun, setSelectedRun] = useState<Run | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [currentPhase, setCurrentPhase] = useState<Phase>('input');
  const [isAgentPanelOpen, setIsAgentPanelOpen] = useState(false);

  const handleTreeSelect = async (tree: ResearchTree) => {
    setSelectedTree(tree);
    setSelectedBranch(null);
    setSelectedRun(null);
    setCurrentPhase('input');

    // Fetch branches for this tree
    try {
      const res = await fetch(`/api/research/trees/${tree.id}`);
      const data = await res.json();
      setBranches(data.branches || []);
    } catch (error) {
      console.error('Failed to fetch branches:', error);
    }
  };

  const handleBranchSelect = async (branch: Branch) => {
    setSelectedBranch(branch);
    setSelectedRun(null);

    // Determine phase based on branch status
    if (branch.status === 'draft') {
      setCurrentPhase('input');
    } else if (branch.status === 'approved') {
      setCurrentPhase('plan');
    } else if (branch.status === 'running') {
      setCurrentPhase('execute');
    } else if (branch.status === 'completed' || branch.status === 'failed') {
      setCurrentPhase('result');
    }

    // Fetch runs for this branch
    try {
      const res = await fetch(`/api/research/branches/${branch.id}/runs`);
      const data = await res.json();
      setRuns(data.runs || []);
    } catch (error) {
      console.error('Failed to fetch runs:', error);
    }
  };

  const handleRunSelect = (run: Run) => {
    setSelectedRun(run);
    setIsAgentPanelOpen(true);
  };

  const handleBranchCreate = async (name: string) => {
    if (!selectedTree) return;

    try {
      const res = await fetch('/api/research/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tree_id: selectedTree.id,
          name,
        }),
      });
      const data = await res.json();
      setBranches([...branches, data.branch]);
      setSelectedBranch(data.branch);
      setCurrentPhase('input');
    } catch (error) {
      console.error('Failed to create branch:', error);
    }
  };

  const handleBranchUpdate = async (updates: Partial<Branch>) => {
    if (!selectedBranch) return;

    try {
      const res = await fetch(`/api/research/branches/${selectedBranch.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      const updatedBranch = data.branch;

      setBranches(branches.map(b => b.id === updatedBranch.id ? updatedBranch : b));
      setSelectedBranch(updatedBranch);
    } catch (error) {
      console.error('Failed to update branch:', error);
    }
  };

  const refreshBranches = async () => {
    if (!selectedTree) return;
    try {
      const res = await fetch(`/api/research/trees/${selectedTree.id}`);
      const data = await res.json();
      setBranches(data.branches || []);
    } catch (error) {
      console.error('Failed to refresh branches:', error);
    }
  };

  return (
    <div className="h-screen w-full">
      <ResizablePanelGroup direction="horizontal" className="h-full">
        {/* Left Panel: Branch Tree */}
        <ResizablePanel defaultSize={20} minSize={15} maxSize={30}>
          <BranchTree
            trees={trees}
            branches={branches}
            runs={runs}
            selectedTree={selectedTree}
            selectedBranch={selectedBranch}
            selectedRun={selectedRun}
            onTreeSelect={handleTreeSelect}
            onTreeCreate={onTreeCreate}
            onBranchSelect={handleBranchSelect}
            onBranchCreate={handleBranchCreate}
            onRunSelect={handleRunSelect}
          />
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Middle Panel: Main Content */}
        <ResizablePanel defaultSize={isAgentPanelOpen ? 50 : 80}>
          <MainContent
            tree={selectedTree}
            branch={selectedBranch}
            runs={runs}
            currentPhase={currentPhase}
            onPhaseChange={setCurrentPhase}
            onBranchUpdate={handleBranchUpdate}
            onRunCreate={async () => {
              if (!selectedBranch) return null;
              const res = await fetch(`/api/research/branches/${selectedBranch.id}/runs`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
              });
              const data = await res.json();
              setRuns([...runs, data.run]);
              setSelectedRun(data.run);
              setIsAgentPanelOpen(true);
              return data.run;
            }}
            onRunSelect={handleRunSelect}
            refreshBranches={refreshBranches}
          />
        </ResizablePanel>

        {/* Right Panel: Agent Detail (collapsible) */}
        {isAgentPanelOpen && (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={30} minSize={20} maxSize={50}>
              <AgentDetailPanel
                run={selectedRun}
                onClose={() => setIsAgentPanelOpen(false)}
              />
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
    </div>
  );
}
