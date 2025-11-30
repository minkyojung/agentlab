import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { AnalyzeContextRequest, AnalyzeContextResponse, Variable } from '@/types/research';
import { getBranchById } from '@/lib/repositories/branches';

const anthropic = new Anthropic();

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

    // Call Claude to analyze and generate plan
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: `You are an AI research assistant helping to plan experiments for AI/ML research.

## Context Sources
${contextSummary || 'No specific context sources provided.'}

## User Intent
${body.intent}

## Inherited Variables (from parent experiment)
${inheritedVariables.length > 0
  ? inheritedVariables.map((v) => `- ${v.name}: ${JSON.stringify(v.value)}`).join('\n')
  : 'None'}

---

Based on the context and intent, generate an experiment plan. Respond in the following JSON format:

{
  "analysis": {
    "paper_insights": ["insight1", "insight2"],
    "experiment_learnings": ["learning1", "learning2"],
    "data_characteristics": ["characteristic1", "characteristic2"]
  },
  "suggested_plan": {
    "hypothesis": "A clear, testable hypothesis statement",
    "variables": [
      {"name": "variable_name", "type": "string|number|boolean", "value": "suggested_value", "source": "suggested", "description": "why this value"}
    ],
    "metrics": ["metric1", "metric2"],
    "execution_steps": ["step1", "step2", "step3"]
  }
}

Be specific and actionable. Focus on practical experiments that can be executed with code.`,
        },
      ],
    });

    // Parse Claude's response
    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';

    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = responseText;
    const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1];
    }

    let parsedResponse: AnalyzeContextResponse;
    try {
      parsedResponse = JSON.parse(jsonStr.trim());
    } catch {
      // If JSON parsing fails, create a structured response from the text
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
    console.error('Failed to analyze context:', error);
    return NextResponse.json(
      { error: 'Failed to analyze context' },
      { status: 500 }
    );
  }
}
