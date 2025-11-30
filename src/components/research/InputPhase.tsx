'use client';

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Branch, ContextSource } from '@/types/research';
import {
  FileText,
  FlaskConical,
  FileSpreadsheet,
  Link,
  Code,
  FileType,
  Upload,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface InputPhaseProps {
  branch: Branch;
  onBranchUpdate: (updates: Partial<Branch>) => Promise<void>;
  onProceed: () => void;
}

export function InputPhase({ branch, onBranchUpdate, onProceed }: InputPhaseProps) {
  const [intent, setIntent] = useState(branch.intent || '');
  const [contextSources, setContextSources] = useState<ContextSource[]>(
    branch.context_sources || []
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    const newSources: ContextSource[] = files.map((file) => ({
      id: uuidv4(),
      type: getFileType(file.name),
      name: file.name,
      uploaded_at: new Date(),
    }));

    setContextSources([...contextSources, ...newSources]);
  }, [contextSources]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const removeSource = (id: string) => {
    setContextSources(contextSources.filter((s) => s.id !== id));
  };

  const handleAnalyze = async () => {
    if (!intent.trim()) return;

    setIsAnalyzing(true);

    try {
      // Save current state
      await onBranchUpdate({
        intent,
        context_sources: contextSources,
      });

      // Call analyze API
      const res = await fetch('/api/research/analyze-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sources: contextSources,
          intent,
          parent_branch_id: branch.parent_branch_id,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to analyze context');
      }

      const data = await res.json();

      // Update branch with generated plan
      await onBranchUpdate({
        hypothesis: data.suggested_plan.hypothesis,
        variables: data.suggested_plan.variables,
        execution_steps: data.suggested_plan.execution_steps,
      });

      onProceed();
    } catch (error) {
      console.error('Failed to analyze context:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getSourceIcon = (type: ContextSource['type']) => {
    switch (type) {
      case 'paper':
        return <FileText className="h-4 w-4" />;
      case 'experiment':
        return <FlaskConical className="h-4 w-4" />;
      case 'csv':
        return <FileSpreadsheet className="h-4 w-4" />;
      case 'url':
        return <Link className="h-4 w-4" />;
      case 'code':
        return <Code className="h-4 w-4" />;
      default:
        return <FileType className="h-4 w-4" />;
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">Context Input</h2>
        <p className="text-muted-foreground">
          Add context sources and describe your experiment intent.
          AI will analyze these to generate an experiment plan.
        </p>
      </div>

      {/* Context Sources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Context Sources
          </CardTitle>
          <CardDescription>
            Drag and drop files or add references to papers, experiments, or data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Drop Zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-muted-foreground/25 hover:border-muted-foreground/50'
            }`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Drag and drop files here, or click to browse
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Supports PDF, CSV, TXT, and code files
            </p>
          </div>

          {/* Source List */}
          {contextSources.length > 0 && (
            <div className="mt-4 space-y-2">
              {contextSources.map((source) => (
                <div
                  key={source.id}
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    {getSourceIcon(source.type)}
                    <div>
                      <p className="text-sm font-medium">{source.name}</p>
                      <Badge variant="outline" className="text-xs mt-1">
                        {source.type}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => removeSource(source.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Experiment Intent */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Experiment Intent
          </CardTitle>
          <CardDescription>
            Describe what you want to achieve with this experiment.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="e.g., I want to improve the retrieval accuracy for hard queries by applying the in-batch negatives technique from the DPR paper..."
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            rows={4}
            className="resize-none"
          />
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3">
        <Button
          onClick={handleAnalyze}
          disabled={!intent.trim() || isAnalyzing}
          className="min-w-[140px]"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Plan
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

function getFileType(filename: string): ContextSource['type'] {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return 'paper';
    case 'csv':
      return 'csv';
    case 'js':
    case 'ts':
    case 'tsx':
    case 'jsx':
    case 'py':
    case 'go':
    case 'rs':
      return 'code';
    default:
      return 'text';
  }
}
