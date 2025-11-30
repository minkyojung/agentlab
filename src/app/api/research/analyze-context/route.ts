import { NextRequest, NextResponse } from 'next/server';
import { spawn, execSync } from 'child_process';
import { AnalyzeContextRequest, AnalyzeContextResponse, Variable } from '@/types/research';
import { getBranchById } from '@/lib/repositories/branches';

const CLAUDE_TIMEOUT_MS = 60000; // 60 seconds

function isClaudeCliAvailable(): boolean {
  try {
    execSync('which claude', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function callClaude(prompt: string, timeoutMs = CLAUDE_TIMEOUT_MS): Promise<string> {
  // Check if Claude CLI is available
  if (!isClaudeCliAvailable()) {
    throw new Error(
      'Claude CLI not found. Please ensure claude-code is installed and available in PATH. ' +
      'This API should be called from an Electron environment with Claude CLI access.'
    );
  }

  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    const stderrChunks: string[] = [];
    let isSettled = false;

    // Setup timeout
    const timeout = setTimeout(() => {
      if (!isSettled) {
        isSettled = true;
        proc.kill('SIGTERM');
        reject(new Error(`Claude CLI timeout after ${timeoutMs}ms. The request took too long to process.`));
      }
    }, timeoutMs);

    const proc = spawn('claude', ['--print', prompt], {
      shell: true,
      env: { ...process.env },
    });

    proc.stdout.on('data', (data) => {
      chunks.push(data.toString());
    });

    proc.stderr.on('data', (data) => {
      const msg = data.toString();
      stderrChunks.push(msg);
      console.error('Claude stderr:', msg);
    });

    proc.on('close', (code) => {
      clearTimeout(timeout);
      if (isSettled) return;
      isSettled = true;

      if (code === 0) {
        resolve(chunks.join(''));
      } else {
        const stderrOutput = stderrChunks.join('').trim();
        reject(new Error(
          `Claude CLI exited with code ${code}${stderrOutput ? `: ${stderrOutput}` : ''}`
        ));
      }
    });

    proc.on('error', (error) => {
      clearTimeout(timeout);
      if (isSettled) return;
      isSettled = true;
      reject(new Error(`Failed to spawn Claude CLI: ${error.message}`));
    });
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AnalyzeContextRequest;

    if (!body.intent) {
      return NextResponse.json(
        { error: 'Intent is required' },
        { status: 400 }
      );
    }

    // Get parent branch variables if specified
    let inheritedVariables: Variable[] = [];
    if (body.parent_branch_id) {
      const parentBranch = await getBranchById(body.parent_branch_id);
      if (parentBranch) {
        inheritedVariables = parentBranch.variables.map((v) => ({
          ...v,
          source: 'inherited' as const,
        }));
      }
    }

    // Build context summary for Claude
    const contextSummary = body.sources
      .map((source) => {
        let summary = `[${source.type.toUpperCase()}] ${source.name}`;
        if (source.content) {
          summary += `\n${source.content.slice(0, 1000)}`;
        }
        if (source.insights) {
          summary += `\nKey insights: ${source.insights.join(', ')}`;
        }
        return summary;
      })
      .join('\n\n');

    // Build prompt for Claude
    const prompt = `You are an AI research assistant helping to plan experiments for AI/ML research.

## Context Sources
${contextSummary || 'No specific context sources provided.'}

## User Intent
${body.intent}

## Inherited Variables (from parent experiment)
${inheritedVariables.length > 0
  ? inheritedVariables.map((v) => `- ${v.name}: ${JSON.stringify(v.value)}`).join('\n')
  : 'None'}

---

Based on the context and intent, generate an experiment plan. Respond ONLY with valid JSON in the following format (no markdown, no explanation, just JSON):

{
  "analysis": {
    "paper_insights": ["insight1", "insight2"],
    "experiment_learnings": ["learning1", "learning2"],
    "data_characteristics": ["characteristic1", "characteristic2"]
  },
  "suggested_plan": {
    "hypothesis": "A clear, testable hypothesis statement",
    "variables": [
      {"name": "variable_name", "type": "string", "value": "suggested_value", "source": "suggested", "description": "why this value"}
    ],
    "metrics": ["metric1", "metric2"],
    "execution_steps": ["step1", "step2", "step3"]
  }
}

Be specific and actionable. Focus on practical experiments that can be executed with code.`;

    // Call Claude Code CLI
    const responseText = await callClaude(prompt);

    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = responseText.trim();
    const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }

    // Try to find JSON object in the response
    const jsonObjectMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonObjectMatch) {
      jsonStr = jsonObjectMatch[0];
    }

    let parsedResponse: AnalyzeContextResponse;
    try {
      parsedResponse = JSON.parse(jsonStr);
    } catch {
      // If JSON parsing fails, create a structured response from the text
      console.error('Failed to parse JSON:', jsonStr);
      parsedResponse = {
        analysis: {
          paper_insights: [],
          experiment_learnings: [],
          data_characteristics: [],
        },
        suggested_plan: {
          hypothesis: body.intent,
          variables: inheritedVariables,
          metrics: ['accuracy', 'latency'],
          execution_steps: [
            'Set up experiment environment',
            'Run baseline evaluation',
            'Apply proposed changes',
            'Run experiment evaluation',
            'Compare results with baseline',
          ],
        },
      };
    }

    // Merge inherited variables with suggested ones
    const allVariables = [
      ...inheritedVariables,
      ...(parsedResponse.suggested_plan.variables || []).filter(
        (v) => !inheritedVariables.some((iv) => iv.name === v.name)
      ),
    ];
    parsedResponse.suggested_plan.variables = allVariables;

    return NextResponse.json(parsedResponse);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to analyze context:', errorMessage, error);

    // Determine appropriate status code and suggestion
    let statusCode = 500;
    let suggestion: string | undefined;

    if (errorMessage.includes('not found') || errorMessage.includes('PATH')) {
      statusCode = 503; // Service Unavailable
      suggestion = 'Please run this application in Electron environment with Claude CLI installed.';
    } else if (errorMessage.includes('timeout')) {
      statusCode = 504; // Gateway Timeout
      suggestion = 'The AI took too long to respond. Please try with a simpler request.';
    } else if (errorMessage.includes('exited with code')) {
      suggestion = 'Claude CLI encountered an error. Check the server logs for details.';
    }

    return NextResponse.json(
      {
        error: 'Failed to analyze context',
        details: errorMessage,
        suggestion,
      },
      { status: statusCode }
    );
  }
}
