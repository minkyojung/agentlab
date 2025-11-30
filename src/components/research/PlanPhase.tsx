'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Branch, Variable } from '@/types/research';
import {
  Lightbulb,
  Settings,
  ListOrdered,
  MessageSquare,
  Pencil,
  Check,
  X,
  Loader2,
  ChevronLeft,
  Play,
  RefreshCw,
} from 'lucide-react';

interface PlanPhaseProps {
  branch: Branch;
  onBranchUpdate: (updates: Partial<Branch>) => Promise<void>;
  onApprove: () => Promise<void>;
  onBack: () => void;
}

export function PlanPhase({ branch, onBranchUpdate, onApprove, onBack }: PlanPhaseProps) {
  const [isEditingHypothesis, setIsEditingHypothesis] = useState(false);
  const [editedHypothesis, setEditedHypothesis] = useState(branch.hypothesis);
  const [isEditingVariables, setIsEditingVariables] = useState(false);
  const [editedVariables, setEditedVariables] = useState<Variable[]>(branch.variables);
  const [isEditingSteps, setIsEditingSteps] = useState(false);
  const [editedSteps, setEditedSteps] = useState<string[]>(branch.execution_steps);
  const [feedback, setFeedback] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const handleSaveHypothesis = async () => {
    await onBranchUpdate({ hypothesis: editedHypothesis });
    setIsEditingHypothesis(false);
  };

  const handleSaveVariables = async () => {
    await onBranchUpdate({ variables: editedVariables });
    setIsEditingVariables(false);
  };

  const handleSaveSteps = async () => {
    await onBranchUpdate({ execution_steps: editedSteps });
    setIsEditingSteps(false);
  };

  const handleRefineWithFeedback = async () => {
    if (!feedback.trim()) return;

    setIsRefining(true);
    try {
      const res = await fetch(`/api/research/branches/${branch.id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback }),
      });

      if (!res.ok) {
        throw new Error('Failed to refine plan');
      }

      const data = await res.json();

      // Update branch with refined plan
      await onBranchUpdate({
        hypothesis: data.updated_plan.hypothesis,
        variables: data.updated_plan.variables,
        execution_steps: data.updated_plan.execution_steps,
      });

      setFeedback('');
      setEditedHypothesis(data.updated_plan.hypothesis);
      setEditedVariables(data.updated_plan.variables);
      setEditedSteps(data.updated_plan.execution_steps);
    } catch (error) {
      console.error('Failed to refine plan:', error);
    } finally {
      setIsRefining(false);
    }
  };

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      await onApprove();
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">{branch.name}</Badge>
            <Badge variant="secondary">DRAFT</Badge>
          </div>
          <h2 className="text-2xl font-bold">Experiment Plan</h2>
          <p className="text-muted-foreground">
            Review and refine the AI-generated plan before execution.
          </p>
        </div>
      </div>

      {/* Hypothesis */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              Hypothesis
            </CardTitle>
            {!isEditingHypothesis ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingHypothesis(true)}
              >
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditedHypothesis(branch.hypothesis);
                    setIsEditingHypothesis(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
                <Button size="sm" onClick={handleSaveHypothesis}>
                  <Check className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditingHypothesis ? (
            <Textarea
              value={editedHypothesis}
              onChange={(e) => setEditedHypothesis(e.target.value)}
              rows={3}
              className="resize-none"
            />
          ) : (
            <p className="text-sm">{branch.hypothesis || 'No hypothesis defined'}</p>
          )}
        </CardContent>
      </Card>

      {/* Variables */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Variables
            </CardTitle>
            {!isEditingVariables ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingVariables(true)}
              >
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditedVariables(branch.variables);
                    setIsEditingVariables(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
                <Button size="sm" onClick={handleSaveVariables}>
                  <Check className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            )}
          </div>
          <CardDescription>
            Configuration variables for this experiment
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isEditingVariables ? (
            <div className="space-y-3">
              {editedVariables.map((variable, index) => (
                <div key={index} className="flex items-center gap-3">
                  <Input
                    value={variable.name}
                    onChange={(e) => {
                      const updated = [...editedVariables];
                      updated[index] = { ...variable, name: e.target.value };
                      setEditedVariables(updated);
                    }}
                    placeholder="Name"
                    className="w-1/3"
                  />
                  <Input
                    value={String(variable.value)}
                    onChange={(e) => {
                      const updated = [...editedVariables];
                      updated[index] = { ...variable, value: e.target.value };
                      setEditedVariables(updated);
                    }}
                    placeholder="Value"
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditedVariables(editedVariables.filter((_, i) => i !== index));
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditedVariables([
                    ...editedVariables,
                    { name: '', type: 'string', value: '', source: 'user' },
                  ]);
                }}
              >
                Add Variable
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {branch.variables.length > 0 ? (
                branch.variables.map((variable, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-muted rounded"
                  >
                    <div className="flex items-center gap-2">
                      <code className="text-sm font-mono">{variable.name}</code>
                      <span className="text-muted-foreground">=</span>
                      <code className="text-sm font-mono text-primary">
                        {JSON.stringify(variable.value)}
                      </code>
                    </div>
                    {variable.source && (
                      <Badge variant="outline" className="text-xs">
                        {variable.source}
                      </Badge>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No variables defined</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Execution Steps */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <ListOrdered className="h-5 w-5" />
              Execution Steps
            </CardTitle>
            {!isEditingSteps ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingSteps(true)}
              >
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditedSteps(branch.execution_steps);
                    setIsEditingSteps(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
                <Button size="sm" onClick={handleSaveSteps}>
                  <Check className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditingSteps ? (
            <div className="space-y-2">
              {editedSteps.map((step, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground w-6">{index + 1}.</span>
                  <Input
                    value={step}
                    onChange={(e) => {
                      const updated = [...editedSteps];
                      updated[index] = e.target.value;
                      setEditedSteps(updated);
                    }}
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditedSteps(editedSteps.filter((_, i) => i !== index));
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditedSteps([...editedSteps, ''])}
              >
                Add Step
              </Button>
            </div>
          ) : (
            <ol className="space-y-2">
              {branch.execution_steps.length > 0 ? (
                branch.execution_steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No steps defined</p>
              )}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* AI Feedback */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Refine with AI
          </CardTitle>
          <CardDescription>
            Provide feedback to let AI refine the experiment plan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="e.g., Add learning rate as a variable, increase the number of epochs..."
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            className="resize-none"
          />
          <Button
            variant="outline"
            onClick={handleRefineWithFeedback}
            disabled={!feedback.trim() || isRefining}
          >
            {isRefining ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Refining...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refine Plan
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack}>
          <ChevronLeft className="h-4 w-4 mr-2" />
          Back to Input
        </Button>
        <Button onClick={handleApprove} disabled={isApproving}>
          {isApproving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Approving...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Approve & Execute
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
