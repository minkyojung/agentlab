const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

// Keep a global reference of the window object
let mainWindow = null;

// Store active Claude processes
const activeProcesses = new Map();

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 15, y: 15 },
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:3002');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../out/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    // Kill all active processes when window closes
    for (const [id, proc] of activeProcesses) {
      proc.kill();
    }
    activeProcesses.clear();
  });
}

// App lifecycle
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for Claude Code CLI

// Execute Claude Code CLI with streaming output
ipcMain.handle('claude:execute', async (event, { runId, prompt, cwd }) => {
  return new Promise((resolve, reject) => {
    try {
      const claudeProcess = spawn('claude', ['--print', prompt], {
        cwd: cwd || process.cwd(),
        env: { ...process.env },
        shell: true,
      });

      activeProcesses.set(runId, claudeProcess);

      let stdout = '';
      let stderr = '';

      claudeProcess.stdout.on('data', (data) => {
        const chunk = data.toString();
        stdout += chunk;
        // Send streaming output to renderer
        mainWindow?.webContents.send('claude:output', { runId, type: 'stdout', data: chunk });
      });

      claudeProcess.stderr.on('data', (data) => {
        const chunk = data.toString();
        stderr += chunk;
        mainWindow?.webContents.send('claude:output', { runId, type: 'stderr', data: chunk });
      });

      claudeProcess.on('close', (code) => {
        activeProcesses.delete(runId);
        mainWindow?.webContents.send('claude:complete', { runId, code, stdout, stderr });
        resolve({ code, stdout, stderr });
      });

      claudeProcess.on('error', (error) => {
        activeProcesses.delete(runId);
        mainWindow?.webContents.send('claude:error', { runId, error: error.message });
        reject(error);
      });
    } catch (error) {
      reject(error);
    }
  });
});

// Execute Claude Code CLI with JSON output (for structured responses)
ipcMain.handle('claude:executeJson', async (event, { prompt, cwd }) => {
  return new Promise((resolve, reject) => {
    try {
      const claudeProcess = spawn('claude', ['--print', '--output-format', 'json', prompt], {
        cwd: cwd || process.cwd(),
        env: { ...process.env },
        shell: true,
      });

      let stdout = '';
      let stderr = '';

      claudeProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      claudeProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      claudeProcess.on('close', (code) => {
        if (code === 0) {
          try {
            const result = JSON.parse(stdout);
            resolve(result);
          } catch {
            resolve({ raw: stdout });
          }
        } else {
          reject(new Error(`Claude exited with code ${code}: ${stderr}`));
        }
      });

      claudeProcess.on('error', (error) => {
        reject(error);
      });
    } catch (error) {
      reject(error);
    }
  });
});

// Kill a running Claude process
ipcMain.handle('claude:kill', async (event, { runId }) => {
  const proc = activeProcesses.get(runId);
  if (proc) {
    proc.kill();
    activeProcesses.delete(runId);
    return { success: true };
  }
  return { success: false, error: 'Process not found' };
});

// Check if Claude CLI is available
ipcMain.handle('claude:check', async () => {
  return new Promise((resolve) => {
    const proc = spawn('claude', ['--version'], { shell: true });

    proc.on('close', (code) => {
      resolve({ available: code === 0 });
    });

    proc.on('error', () => {
      resolve({ available: false });
    });
  });
});
