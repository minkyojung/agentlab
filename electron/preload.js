const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Claude Code CLI operations
  claude: {
    // Execute Claude with streaming output
    execute: (runId, prompt, cwd) =>
      ipcRenderer.invoke('claude:execute', { runId, prompt, cwd }),

    // Execute Claude and get JSON response
    executeJson: (prompt, cwd) =>
      ipcRenderer.invoke('claude:executeJson', { prompt, cwd }),

    // Kill a running process
    kill: (runId) => ipcRenderer.invoke('claude:kill', { runId }),

    // Check if Claude CLI is available
    check: () => ipcRenderer.invoke('claude:check'),

    // Listen for streaming output
    onOutput: (callback) => {
      const handler = (event, data) => callback(data);
      ipcRenderer.on('claude:output', handler);
      return () => ipcRenderer.removeListener('claude:output', handler);
    },

    // Listen for completion
    onComplete: (callback) => {
      const handler = (event, data) => callback(data);
      ipcRenderer.on('claude:complete', handler);
      return () => ipcRenderer.removeListener('claude:complete', handler);
    },

    // Listen for errors
    onError: (callback) => {
      const handler = (event, data) => callback(data);
      ipcRenderer.on('claude:error', handler);
      return () => ipcRenderer.removeListener('claude:error', handler);
    },
  },

  // Platform info
  platform: process.platform,
  isElectron: true,
});
