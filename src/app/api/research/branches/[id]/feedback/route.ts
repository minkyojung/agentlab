import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getBranchById } from '@/lib/repositories/branches';

const anthropic = new Anthropic();

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const { feedback } = await request.json();

    if (!feedback) {
      return NextResponse.json(
        { error: 'Feedback is required' },
        { status: 400 }
      );
    }

    const branch = await getBranchById(id);
    if (!branch) {
      return NextResponse.json(
        { error: 'Branch not found' },
        { status: 404 }
      );
    }

    // Call Claude to refine the plan based on feedback
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: `You are an AI research assistant helping to refine experiment plans.

## Current Plan

**Hypothesis:**
${branch.hypothesis}

**Variables:**
${branch.variables.map((v) => `- ${v.name}: ${JSON.stringify(v.value)} (${v.source || 'manual'})`).join('\n')}

**Execution Steps:**
${branch.execution_steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

---

## User Feedback
${feedback}

---

Based on the feedback, provide an updated plan. Respond in the following JSON format:

{
  "updated_plan": {
    "hypothesis": "Updated hypothesis (or keep original if not mentioned)",
    "variables": [
      {"name": "variable_name", "type": "string|number|boolean", "value": "value", "source": "user|suggested", "description": "why"}
    ],
    "execution_steps": ["step1", "step2", "step3"]
  }
}

Only modify what the user asked for. Keep other parts unchanged.`,
        },
      ],
    });

    // Parse Claude's response
    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';

    // Extract JSON from response
    let jsonStr = responseText;
    const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1];
    }

    let parsedResponse;
    try {
      parsedResponse = JSON.parse(jsonStr.trim());
    } catch {
      // If parsing fails, return the original plan
      parsedResponse = {
        updated_plan: {
          hypothesis: branch.hypothesis,
          variables: branch.variables,
          execution_steps: branch.execution_steps,
        },
      };
    }

    return NextResponse.json(parsedResponse);
  } catch (error) {
    console.error('Failed to process feedback:', error);
    return NextResponse.json(
      { error: 'Failed to process feedback' },
      { status: 500 }
    );
  }
}
