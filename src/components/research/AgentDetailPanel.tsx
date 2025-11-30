'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Run, AgentLogEntry } from '@/types/research';
import {
  X,
  Brain,
  Wrench,
  MessageSquare,
  AlertCircle,
  ChevronRight,
  FileText,
  Search,
  Code,
  Terminal,
  Loader2,
} from 'lucide-react';

interface AgentDetailPanelProps {
  run: Run | null;
  onClose: () => void;
}

export function AgentDetailPanel({ run, onClose }: AgentDetailPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [run?.agent_log]);

  if (!run) {
    return (
      <div className="h-full flex flex-col border-l bg-muted/30">
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Brain className="h-4 w-4" />
            Agent Detail
          </h3>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <p className="text-sm">Select a run to view agent details</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col border-l bg-muted/30">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Brain className="h-4 w-4" />
            Agent Detail
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Run #{run.run_number}
            <Badge variant="outline" className="ml-2 text-[10px]">
              {run.status}
            </Badge>
          </p>
        </div>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Log Stream */}
      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="p-4 space-y-3">
          {run.agent_log.length > 0 ? (
            run.agent_log.map((entry, index) => (
              <LogEntry key={index} entry={entry} />
            ))
          ) : run.status === 'running' ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Waiting for agent activity...
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No agent logs available for this run.
            </p>
          )}
        </div>
      </ScrollArea>

      {/* Run Info Footer */}
      <div className="p-4 border-t bg-background">
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-muted-foreground">Started</p>
            <p className="font-medium">
              {run.started_at
                ? new Date(run.started_at).toLocaleTimeString()
                : '-'}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Duration</p>
            <p className="font-medium">
              {run.duration_ms ? `${(run.duration_ms / 1000).toFixed(1)}s` : '-'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface LogEntryProps {
  entry: AgentLogEntry;
}

function LogEntry({ entry }: LogEntryProps) {
  const timestamp = new Date(entry.timestamp).toLocaleTimeString();

  switch (entry.type) {
    case 'thinking':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Brain className="h-3 w-3 text-purple-500" />
            <span>Thinking</span>
            <span className="ml-auto">{timestamp}</span>
          </div>
          <div className="pl-5 text-sm text-muted-foreground italic">
            {entry.content}
          </div>
        </div>
      );

    case 'tool_call':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <Wrench className="h-3 w-3 text-blue-500" />
            <span className="font-medium">Tool Call</span>
            <Badge variant="outline" className="text-[10px]">
              {entry.tool_name}
            </Badge>
            <span className="ml-auto text-muted-foreground">{timestamp}</span>
          </div>
          <div className="pl-5">
            <ToolInput toolName={entry.tool_name} input={entry.tool_input} />
          </div>
        </div>
      );

    case 'tool_result':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            {entry.is_error ? (
              <AlertCircle className="h-3 w-3 text-red-500" />
            ) : (
              <ChevronRight className="h-3 w-3 text-green-500" />
            )}
            <span className={entry.is_error ? 'text-red-500' : 'text-green-600'}>
              Result
            </span>
            <Badge
              variant={entry.is_error ? 'destructive' : 'outline'}
              className="text-[10px]"
            >
              {entry.tool_name}
            </Badge>
            <span className="ml-auto text-muted-foreground">{timestamp}</span>
          </div>
          <div className="pl-5">
            <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-32">
              {entry.result.length > 500
                ? `${entry.result.slice(0, 500)}...`
                : entry.result}
            </pre>
          </div>
        </div>
      );

    case 'message':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <MessageSquare className="h-3 w-3 text-primary" />
            <span>Message</span>
            <span className="ml-auto">{timestamp}</span>
          </div>
          <div className="pl-5 text-sm">
            {entry.content}
          </div>
        </div>
      );

    case 'error':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <AlertCircle className="h-3 w-3 text-red-500" />
            <span className="text-red-500 font-medium">Error</span>
            <span className="ml-auto text-muted-foreground">{timestamp}</span>
          </div>
          <div className="pl-5">
            <pre className="text-xs bg-red-500/10 text-red-500 p-2 rounded overflow-x-auto">
              {entry.error}
            </pre>
          </div>
        </div>
      );

    default:
      return null;
  }
}

interface ToolInputProps {
  toolName: string;
  input: Record<string, unknown>;
}

function ToolInput({ toolName, input }: ToolInputProps) {
  const getToolIcon = () => {
    switch (toolName.toLowerCase()) {
      case 'read':
        return <FileText className="h-3 w-3" />;
      case 'grep':
      case 'glob':
        return <Search className="h-3 w-3" />;
      case 'bash':
        return <Terminal className="h-3 w-3" />;
      case 'write':
      case 'edit':
        return <Code className="h-3 w-3" />;
      default:
        return <Wrench className="h-3 w-3" />;
    }
  };

  // Show abbreviated input based on tool type
  const getAbbreviatedInput = () => {
    if (toolName === 'Read' && input.file_path) {
      return (
        <span className="text-xs font-mono text-muted-foreground">
          {String(input.file_path)}
        </span>
      );
    }
    if (toolName === 'Bash' && input.command) {
      return (
        <span className="text-xs font-mono text-muted-foreground">
          $ {String(input.command)}
        </span>
      );
    }
    if (toolName === 'Grep' && input.pattern) {
      return (
        <span className="text-xs font-mono text-muted-foreground">
          /{String(input.pattern)}/
        </span>
      );
    }

    return (
      <pre className="text-xs text-muted-foreground overflow-x-auto">
        {JSON.stringify(input, null, 2)}
      </pre>
    );
  };

  return (
    <div className="flex items-start gap-2 text-xs bg-muted p-2 rounded">
      {getToolIcon()}
      <div className="min-w-0 flex-1">{getAbbreviatedInput()}</div>
    </div>
  );
}
