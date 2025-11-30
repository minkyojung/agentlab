'use client';

import { useEffect, useCallback, useRef } from 'react';

interface UseClaudeOptions {
  onOutput?: (runId: string, type: 'stdout' | 'stderr', data: string) => void;
  onComplete?: (runId: string, code: number, stdout: string, stderr: string) => void;
  onError?: (runId: string, error: string) => void;
}

export function useClaude(options: UseClaudeOptions = {}) {
  const { onOutput, onComplete, onError } = options;
  const cleanupFns = useRef<(() => void)[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.electronAPI) {
      return;
    }

    const api = window.electronAPI.claude;

    if (onOutput) {
      cleanupFns.current.push(
        api.onOutput((data) => onOutput(data.runId, data.type, data.data))
      );
    }

    if (onComplete) {
      cleanupFns.current.push(
        api.onComplete((data) =>
          onComplete(data.runId, data.code, data.stdout, data.stderr)
        )
      );
    }

    if (onError) {
      cleanupFns.current.push(
        api.onError((data) => onError(data.runId, data.error))
      );
    }

    return () => {
      cleanupFns.current.forEach((fn) => fn());
      cleanupFns.current = [];
    };
  }, [onOutput, onComplete, onError]);

  const execute = useCallback(
    async (runId: string, prompt: string, cwd?: string) => {
      if (typeof window === 'undefined' || !window.electronAPI) {
        throw new Error('Electron API not available');
      }
      return window.electronAPI.claude.execute(runId, prompt, cwd);
    },
    []
  );

  const executeJson = useCallback(async (prompt: string, cwd?: string) => {
    if (typeof window === 'undefined' || !window.electronAPI) {
      throw new Error('Electron API not available');
    }
    return window.electronAPI.claude.executeJson(prompt, cwd);
  }, []);

  const kill = useCallback(async (runId: string) => {
    if (typeof window === 'undefined' || !window.electronAPI) {
      throw new Error('Electron API not available');
    }
    return window.electronAPI.claude.kill(runId);
  }, []);

  const isAvailable = useCallback(async () => {
    if (typeof window === 'undefined' || !window.electronAPI) {
      return false;
    }
    const result = await window.electronAPI.claude.check();
    return result.available;
  }, []);

  const isElectron =
    typeof window !== 'undefined' && !!window.electronAPI?.isElectron;

  return {
    execute,
    executeJson,
    kill,
    isAvailable,
    isElectron,
  };
}
