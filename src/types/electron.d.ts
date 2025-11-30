interface ClaudeOutput {
  runId: string;
  type: 'stdout' | 'stderr';
  data: string;
}

interface ClaudeComplete {
  runId: string;
  code: number;
  stdout: string;
  stderr: string;
}

interface ClaudeError {
  runId: string;
  error: string;
}

interface ClaudeAPI {
  execute: (
    runId: string,
    prompt: string,
    cwd?: string
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  executeJson: (prompt: string, cwd?: string) => Promise<unknown>;
  kill: (runId: string) => Promise<{ success: boolean; error?: string }>;
  check: () => Promise<{ available: boolean }>;
  onOutput: (callback: (data: ClaudeOutput) => void) => () => void;
  onComplete: (callback: (data: ClaudeComplete) => void) => () => void;
  onError: (callback: (data: ClaudeError) => void) => () => void;
}

interface ElectronAPI {
  claude: ClaudeAPI;
  platform: string;
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
