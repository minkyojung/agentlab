'use client';

import { FolderTree, GitBranch } from 'lucide-react';

interface EmptyStateProps {
  type: 'tree' | 'branch';
  treeName?: string;
}

export function EmptyState({ type, treeName }: EmptyStateProps) {
  if (type === 'tree') {
    return (
      <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
        <FolderTree className="h-12 w-12 mb-4" />
        <h3 className="text-lg font-medium mb-2">Select a Research Tree</h3>
        <p className="text-sm text-center max-w-md">
          Choose a research tree from the sidebar to get started,
          or create a new one to begin your experiments.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
      <GitBranch className="h-12 w-12 mb-4" />
      <h3 className="text-lg font-medium mb-2">Select or Create a Branch</h3>
      <p className="text-sm text-center max-w-md">
        {treeName ? (
          <>
            Select a branch from <span className="font-medium">{treeName}</span> to view its details,
            or create a new experiment branch.
          </>
        ) : (
          'Select a branch to view its details, or create a new experiment branch.'
        )}
      </p>
    </div>
  );
}
