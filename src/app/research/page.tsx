'use client';

import { useEffect, useState } from 'react';
import { ResearchLayout } from '@/components/research';
import { ResearchTree } from '@/types/research';
import { Loader2 } from 'lucide-react';

export default function ResearchPage() {
  const [trees, setTrees] = useState<ResearchTree[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchTrees();
  }, []);

  const fetchTrees = async () => {
    try {
      const res = await fetch('/api/research/trees');
      const data = await res.json();
      setTrees(data.trees || []);
    } catch (error) {
      console.error('Failed to fetch trees:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTreeCreate = async (name: string, description?: string) => {
    try {
      const res = await fetch('/api/research/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      setTrees([...trees, data.tree]);
    } catch (error) {
      console.error('Failed to create tree:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <ResearchLayout trees={trees} onTreeCreate={handleTreeCreate} />;
}
