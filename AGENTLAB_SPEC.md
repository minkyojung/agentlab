# AgentLab - Technical Specification

> Context-Aware Agentic Research Platform for AI Product Developers

---

## Table of Contents

1. [Overview](#1-overview)
2. [Core Concepts](#2-core-concepts)
3. [Architecture](#3-architecture)
4. [User Flow](#4-user-flow)
5. [Sidebar: Experiment History](#5-sidebar-experiment-history)
6. [Data Models](#6-data-models)
7. [API Specification](#7-api-specification)
8. [Implementation Plan](#8-implementation-plan)
9. [Database Setup](#9-database-setup)
10. [Deployment](#10-deployment)
11. [Contributing](#11-contributing)
12. [Appendix](#appendix)

---

## 1. Overview

### 1.1 What is AgentLab?

AgentLab은 AI 제품 개발자들이 RAG, Persistent Memory, LLM 파이프라인 등의 연구를 **에이전틱하게** 수행할 수 있도록 돕는 플랫폼입니다.

**핵심 기능:**
- 📄 **Context-Aware Planning**: 논문, 이전 실험, 데이터를 입력하면 AI가 실험 계획 생성
- 🌳 **Git-like Branching**: 실험을 브랜치로 관리, Baseline 시스템으로 best 설정 추적
- 🤖 **Agentic Execution**: Human-in-the-Loop 승인 후 AI가 자동으로 실험 실행
- 📊 **Automatic Comparison**: Baseline과 결과 자동 비교, 시각화

### 1.2 Background

[mshumer/autonomous-researcher](https://github.com/mshumer/autonomous-researcher)를 참고하되, 연구자 중심의 워크플로우에 맞게 재설계한 도구.

**autonomous-researcher의 접근:**
- 질문 입력 → AI가 알아서 실험 → 결과 (Paper 형식)
- 완전 자율 실행, 사용자 개입 최소화

**AgentLab의 접근:**
- 소스 + 의도 입력 → 계획 리뷰 → **승인 후 실행** → 결과 비교 → Baseline 승격
- 사용자 승인 기반, 점진적 개선에 초점

### 1.3 Comparison

| 항목      | autonomous-researcher | AgentLab                     |
| --------- | --------------------- | ---------------------------- |
| 실행 방식 | 완전 자율             | **승인 기반**                |
| 입력      | 질문만                | 소스(논문/CSV) + 의도        |
| 계획      | AI가 알아서           | **리뷰 & 수정 가능**         |
| 결과물    | 학술 Paper            | 웹 문서 + 차트               |
| 비교      | 없음                  | **Baseline 대비 비교**       |
| 후속      | 없음                  | **Baseline 승격**            |
| 실행 환경 | Modal GPU 샌드박스    | **Claude Code CLI**          |
| 비용      | API 호출 비용         | **Claude Code Max (무제한)** |
| 스키마    | 고정                  | **Domain-Agnostic**          |

### 1.4 Target Users

- **AI 제품 개발자**: RAG, 에이전트, LLM 애플리케이션 개발자
- **ML 연구자**: 알고리즘 비교, 하이퍼파라미터 튜닝 연구자
- **스타트업 개발자**: 빠른 실험, 이터레이션이 필요한 팀

### 1.5 Core Value Proposition

> "AI 제품 개발자가 자신의 소프트웨어에 적용될 연구를 에이전틱하게 수행하며 생산성을 높인다"

### 1.6 Tech Stack

```
Frontend:  React + TypeScript + Tailwind CSS + shadcn/ui
Backend:   Next.js API Routes
Execution: Claude Code CLI (subprocess)
Storage:   PostgreSQL + pgvector + config YAML files
AI:        Claude Sonnet 4 (Anthropic)
```

---

## 2. Core Concepts

### 2.1 Git-like Branching Model

```
● main (baseline) ─────────────────────────────────────────►
    │
    ├─● experiment/large-embedding ──► (promote) ──► new main
    │
    ├─● experiment/hybrid-search
    │   ├─ Run #1: keyword_weight=0.3
    │   ├─ Run #2: keyword_weight=0.5 ← best
    │   └─ Run #3: keyword_weight=0.7
    │
    └─● experiment/larger-chunks ──► (archived)
```

| Git Concept | AgentLab Equivalent |
|-------------|---------------------|
| main branch | Baseline (현재 best 설정) |
| feature branch | Experiment (가설 검증) |
| commit | Run (단일 실행 결과) |
| merge | Promote to Baseline |
| branch history | Experiment Lineage |

### 2.2 Domain-Agnostic Schema

AgentLab은 특정 도메인(RAG, Memory 등)에 종속되지 않고 **어떤 연구에든** 사용할 수 있습니다.

**기존 (Domain-Specific)**
```typescript
// Memory Research에 종속된 고정 스키마
{
  embedding_model: "text-embedding-3-small",
  chunking_strategy: "semantic",
  similarity_threshold: 0.7
}
```

**AgentLab (Domain-Agnostic)**
```typescript
// 어떤 연구든 가능한 유연한 스키마
{
  variables: [
    { name: "embedding_model", type: "string", value: "text-embedding-3-small" },
    { name: "chunking_strategy", type: "string", value: "semantic" },
    { name: "similarity_threshold", type: "number", value: 0.7 }
  ],
  metrics: [
    { name: "f1_score", value: 0.86 },
    { name: "latency_ms", value: 245 }
  ]
}
```

### 2.3 Context-Aware Planning

```
┌─────────────────────────────────────────────────────────────┐
│  Context Sources                                            │
│  ───────────────────────────────────────────────────────    │
│  📄 Paper: dense-passage-retrieval.pdf                      │
│     → "In-batch negatives improve training efficiency"      │
│                                                             │
│  📊 Experiment: exp-007 (f1=0.81)                           │
│     → "Hybrid search helped, but hard queries still weak"   │
│                                                             │
│  📁 CSV: benchmark_queries.csv                              │
│     → "40% hard queries, correlate with low similarity"     │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  AI-Generated Plan                                          │
│  ───────────────────────────────────────────────────────    │
│  Hypothesis: "DPR의 in-batch negative 적용으로              │
│              hard query 성능 개선"                          │
│                                                             │
│  Suggested Variables:                                       │
│  - training_method: "in_batch_negatives"  ← from paper      │
│  - batch_size: 128                        ← from paper      │
│  - eval_subset: "hard_queries"            ← from CSV        │
│                                                             │
│  Execution Steps:                                           │
│  1. Re-train embedding with in-batch negatives              │
│  2. Evaluate on hard query subset                           │
│  3. Compare with exp-007 baseline                           │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Architecture

### 3.1 System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              AgentLab                                    │
│                                                                         │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                     Web UI (localhost:3000)                      │   │
│   │   ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐           │   │
│   │   │  Input  │→ │  Plan   │→ │ Execute │→ │ Result  │           │   │
│   │   │  Phase  │  │  Phase  │  │  Phase  │  │  Phase  │           │   │
│   │   └─────────┘  └─────────┘  └─────────┘  └─────────┘           │   │
│   └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                                    ▼                                    │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                    Next.js API Routes                            │   │
│   │   /api/research/analyze-context  - Context 분석 & Plan 생성     │   │
│   │   /api/research/branches/:id/runs - 실행 (SSE 스트리밍)         │   │
│   │   /api/research/compare          - 결과 비교                    │   │
│   │   /api/research/branches/:id/promote - Baseline 승격            │   │
│   └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                                    ▼                                    │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                    Claude Code CLI                               │   │
│   │   child_process.spawn('claude', ['--print', prompt])            │   │
│   │   - 로컬 파일 시스템 접근                                        │   │
│   │   - 코드 생성 & 실행                                             │   │
│   │   - 결과 stdout 스트리밍                                         │   │
│   └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                                    ▼                                    │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                    Config & Storage                              │   │
│   │   config/default.yaml        - Baseline 설정                     │   │
│   │   config/experiments/*.yaml  - 실험 기록                         │   │
│   │   PostgreSQL + pgvector      - 실험 결과 + 벡터 데이터           │   │
│   └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Component Structure

```
src/
├── app/
│   ├── research/                    # 연구 도구 메인 페이지
│   │   └── page.tsx
│   └── api/
│       └── research/
│           ├── trees/route.ts       # Research Trees CRUD
│           ├── branches/route.ts    # Branches CRUD
│           ├── analyze-context/route.ts  # Context 분석 & Plan 생성
│           ├── runs/route.ts        # 실행 API (SSE)
│           └── compare/route.ts     # 비교 API
│
├── components/
│   ├── research/
│   │   ├── ResearchLayout.tsx       # 전체 레이아웃 (Main + Sidebar)
│   │   ├── BranchTree.tsx           # 왼쪽 브랜치 트리
│   │   ├── InputPhase.tsx           # Phase 1: Context 입력
│   │   ├── PlanPhase.tsx            # Phase 2: 계획 리뷰
│   │   ├── ExecutePhase.tsx         # Phase 3: 실행
│   │   ├── ResultPhase.tsx          # Phase 4: 결과
│   │   ├── PlanEditor.tsx           # 계획 편집기 (직접 편집)
│   │   ├── FeedbackInput.tsx        # AI 피드백 입력
│   │   ├── ExecutionConsole.tsx     # 실행 콘솔 (터미널 스타일)
│   │   ├── ResultChart.tsx          # 결과 차트
│   │   └── BaselinePromote.tsx      # Baseline 승격 UI
│   └── ui/                          # 공통 UI 컴포넌트 (shadcn)
│       ├── ProgressBar.tsx
│       ├── StatusBadge.tsx
│       └── StreamingMarkdown.tsx
│
├── lib/
│   ├── claude-executor.ts           # Claude Code CLI 실행
│   ├── context-analyzer.ts          # Context 분석 로직
│   ├── experiment-store.ts          # 실험 상태 관리
│   └── config-manager.ts            # YAML 설정 관리
│
└── types/
    └── research.ts                  # 연구 관련 타입 정의
```

### 3.3 Component Mapping (from autonomous-researcher)

| autonomous-researcher   | AgentLab                | 역할                           |
| ----------------------- | ----------------------- | ------------------------------ |
| `LabNotebook.tsx`       | `ResearchLayout.tsx`    | 메인 레이아웃, Phase 관리      |
| `CredentialPrompt.tsx`  | (불필요)                | Claude Code Max 사용           |
| `Console.tsx`           | `ExecutionConsole.tsx`  | 터미널 스타일 로그 출력        |
| `AgentNotebook.tsx`     | `ExecutePhase.tsx`      | 실행 과정 표시                 |
| `NotebookCell.tsx`      | (통합)                  | 개별 실행 단계                 |
| `FindingsRail.tsx`      | `BranchTree.tsx`        | 사이드바 (브랜치 트리)         |
| `ResearchPaper.tsx`     | `ResultPhase.tsx`       | 결과 표시 (Paper 대신 웹 문서) |
| `StatusBadge.tsx`       | `StatusBadge.tsx`       | 상태 표시                      |
| `StreamingMarkdown.tsx` | `StreamingMarkdown.tsx` | 스트리밍 마크다운 렌더링       |

---

## 4. User Flow

### 4.1 Phase 1: Input (Context 입력)

**목적:** 실험의 Context와 의도를 정의

**UI 구성:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│  📎 Context Sources                                                      │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  [드래그 앤 드롭 또는 클릭하여 파일 추가]                          │   │
│  │                                                                  │   │
│  │  ✓ 📄 dense-passage-retrieval.pdf              [x 제거]          │   │
│  │  ✓ 📊 exp-007 (f1=0.81)                        [x 제거]          │   │
│  │  ✓ 📁 benchmark_queries.csv                   [x 제거]          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  💬 실험 의도                                                           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  DPR 논문의 in-batch negatives 기법을 적용해서                    │   │
│  │  hard query 성능을 개선하고 싶어                                  │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  📊 비교 대상                                                           │
│  [✓] Baseline (main - F1: 72.0%)                                       │
│  [ ] exp-007 (F1: 81.0%)                                               │
│                                                                         │
│                              [📋 계획 생성]                             │
└─────────────────────────────────────────────────────────────────────────┘
```

**입력 데이터:**

```typescript
interface ExperimentInput {
  context_sources: ContextSource[];  // 첨부된 논문/실험/CSV
  intent: string;                    // 실험 의도
  compare_with: string[];            // 비교 대상 브랜치 ID
}

interface ContextSource {
  type: 'paper' | 'experiment' | 'csv' | 'url' | 'code' | 'text';
  name: string;
  content?: string;
  reference_id?: string;  // 이전 실험 ID 등
}
```

### 4.2 Phase 2: Plan Review (계획 리뷰 & 승인)

**목적:** AI가 생성한 계획을 리뷰하고 수정/승인

**UI 구성:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│  📋 실험 계획서: experiment/dpr-training                    [DRAFT]     │
│  ═══════════════════════════════════════════════════════════════════   │
│                                                                         │
│  **Context 분석 결과**                                                  │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  📄 Paper: "In-batch negatives가 학습 효율성 개선"               │   │
│  │  📊 Exp-007: "Hybrid search 도움됨, hard query는 여전히 약함"    │   │
│  │  📁 CSV: "40% hard queries, low similarity와 상관관계"           │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  **가설**                                              [✏️ 편집]        │
│  DPR의 in-batch negative training으로                                  │
│  hard query F1 스코어 15% 이상 향상될 것                               │
│                                                                         │
│  **Variables (from baseline)**                         [✏️ 편집]        │
│  training_method: "standard" → "in_batch_negatives"   ← from paper     │
│  batch_size: 32 → 128                                 ← from paper     │
│  eval_subset: "all" → "hard_queries"                  ← from CSV       │
│                                                                         │
│  **실험 단계**                                          [✏️ 편집]        │
│  1. 기존 임베딩 모델 백업                                              │
│  2. In-batch negatives로 재학습                                        │
│  3. Hard query subset으로 평가                                         │
│  4. Baseline 대비 비교                                                 │
│                                                                         │
│  ───────────────────────────────────────────────────────────────────   │
│                                                                         │
│  💬 피드백 (AI에게 수정 요청)                                           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  "학습 epoch 수도 변수로 추가해줘"                                │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  [🔄 피드백 반영]                                                       │
│                                                                         │
│        [🔄 계획 수정]        [✅ 승인 & 실행]        [❌ 취소]          │
└─────────────────────────────────────────────────────────────────────────┘
```

**수정 방식:**

1. **직접 편집**: [✏️ 편집] 버튼 → 인라인 편집 모드
2. **AI 피드백**: 피드백 입력 → [🔄 피드백 반영] → AI가 계획 수정

### 4.3 Phase 3: Execution (실행)

**목적:** 승인된 계획을 Claude Code로 실행하고 모니터링

**UI 구성:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│  🔬 experiment/dpr-training 실행 중...                                   │
│  ═══════════════════════════════════════════════════════════════════   │
│                                                                         │
│  Progress:  ████████████░░░░░░  Step 2/4                               │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  ✅ 1. 기존 임베딩 모델 백업                                     │   │
│  │       └─ Backed up to: models/backup/embedding-v1.pt            │   │
│  │                                                                  │   │
│  │  🔄 2. In-batch negatives로 재학습                               │   │
│  │       └─ Training... epoch 3/10 (loss: 0.234)                   │   │
│  │                                                                  │   │
│  │  ⏳ 3. Hard query subset으로 평가                                │   │
│  │  ⏳ 4. Baseline 대비 비교                                        │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  Console                                                               │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  14:23:01  $ claude --print "backup current embedding..."       │   │
│  │  14:23:15  Backed up embedding model                            │   │
│  │  14:23:16  $ python train.py --method in_batch_negatives        │   │
│  │  14:23:20  Starting training with batch_size=128                │   │
│  │  14:25:30  Epoch 3/10 completed, loss: 0.234                    │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│                              [⏸ 일시정지]  [🛑 중단]                    │
└─────────────────────────────────────────────────────────────────────────┘
```

**실행 방식:**

```typescript
// Claude Code CLI 실행
const claude = spawn('claude', ['--print', stepPrompt], {
  cwd: projectRoot,
});

// SSE로 실시간 스트리밍
claude.stdout.on('data', (data) => {
  sseController.enqueue(
    `data: ${JSON.stringify({
      type: 'output',
      content: data.toString(),
    })}\n\n`
  );
});
```

**SSE Event Types:**
```
data: {"type":"step_start","step":1,"description":"기존 임베딩 모델 백업"}
data: {"type":"output","content":"Backing up model..."}
data: {"type":"step_complete","step":1,"output":"Backed up to models/backup/"}
data: {"type":"step_start","step":2,"description":"In-batch negatives로 재학습"}
...
data: {"type":"complete","metrics":[{"name":"f1_score","value":0.89}]}
```

### 4.4 Phase 4: Result & Baseline Promotion (결과 & 승격)

**목적:** 결과 확인, Baseline 비교, 승격 결정

**UI 구성:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│  📊 experiment/dpr-training 결과                          [COMPLETED]   │
│  ═══════════════════════════════════════════════════════════════════   │
│                                                                         │
│  **최종 스코어 비교**                                                   │
│  ┌───────────────────────────────────────────────────────────────┐     │
│  │              F1 Score (Hard Queries)                          │     │
│  │                                                               │     │
│  │   Baseline (main)            ████████████░░░  72.0%           │     │
│  │   This experiment            █████████████████  89.2%         │     │
│  │                                                               │     │
│  │   차이: +17.2%  ✅ 가설 검증됨 (목표: +15%)                    │     │
│  └───────────────────────────────────────────────────────────────┘     │
│                                                                         │
│  **상세 Metrics**                                                       │
│  ┌───────────────────────────────────────────────────────────────┐     │
│  │   Metric          Baseline    This        Diff                │     │
│  │   ────────────────────────────────────────────────────────── │     │
│  │   f1_score        72.0%       89.2%       +17.2%  ✅          │     │
│  │   precision       75.3%       91.1%       +15.8%  ✅          │     │
│  │   recall          69.1%       87.4%       +18.3%  ✅          │     │
│  │   latency_ms      245         312         +27.3%  ⚠️          │     │
│  └───────────────────────────────────────────────────────────────┘     │
│                                                                         │
│  **결론**                                                               │
│  In-batch negative training으로 hard query F1 17.2% 향상.              │
│  Latency 증가는 batch inference로 최적화 가능.                          │
│                                                                         │
│  **생성/수정된 파일**                                                   │
│  • models/embedding-dpr-v1.pt (신규)                                   │
│  • config/experiments/dpr-training.yaml (저장됨)                       │
│                                                                         │
│  ═══════════════════════════════════════════════════════════════════   │
│                                                                         │
│  🎯 Baseline 승격                                                       │
│  ┌───────────────────────────────────────────────────────────────┐     │
│  │  이 실험이 현재 baseline보다 우수합니다.                        │     │
│  │                                                                │     │
│  │  승격 시 변경:                                                 │     │
│  │  • config/default.yaml 업데이트                               │     │
│  │    - training_method: "in_batch_negatives"                    │     │
│  │    - batch_size: 128                                          │     │
│  │                                                                │     │
│  │       [✅ Baseline으로 승격]      [📁 결과만 저장]              │     │
│  └───────────────────────────────────────────────────────────────┘     │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

**Baseline 승격 로직:**

```typescript
async function promoteToBaseline(branchId: string) {
  // 1. 브랜치의 best run 가져오기
  const branch = await getBranch(branchId);
  const bestRun = await getBestRun(branchId);

  // 2. 현재 baseline 브랜치 찾기
  const currentBaseline = await getBaselineBranch(branch.tree_id);

  // 3. baseline 플래그 변경
  await updateBranch(currentBaseline.id, { is_baseline: false });
  await updateBranch(branchId, { is_baseline: true });

  // 4. config/default.yaml 업데이트
  const newConfig = mergeVariables(currentBaseline.variables, branch.variables);
  await writeYaml('config/default.yaml', newConfig);

  // 5. 기록 저장
  await createPromotionRecord({
    from_branch: currentBaseline.id,
    to_branch: branchId,
    promoted_at: new Date(),
    metrics_diff: calculateDiff(currentBaseline, branch),
  });
}
```

---

## 5. Sidebar: Branch Tree

**UI 구성:**

```
┌────────────────────────┐
│  🌳 RAG Optimization    │
│  ─────────────────────│
│                        │
│  ● main (baseline)     │
│  │ └─ Run #1           │
│  │   f1=72.0%          │
│  │                     │
│  ├─● exp/dpr-training  │
│  │ ├─ Run #1           │
│  │ │  f1=85.3%         │
│  │ └─ Run #2 ★         │
│  │    f1=89.2%         │
│  │    [진행중...]       │
│  │                     │
│  ├─● exp/hybrid-search │
│  │ └─ Run #1           │
│  │    f1=81.0%         │
│  │                     │
│  └─○ exp/large-chunks  │
│    (archived)          │
│                        │
│  ─────────────────────│
│  [+ 새 브랜치]          │
└────────────────────────┘
```

**기능:**
- 모든 브랜치 및 Run 히스토리 표시
- Baseline 대비 성능 비교
- 클릭 시 해당 브랜치/Run 상세 보기
- 진행 중인 실행 상태 표시
- ★ 표시: 브랜치 내 best run

---

## 6. Data Models

### 6.1 TypeScript Types

```typescript
// types/research.ts

// ===== Core Entities =====

export interface ResearchTree {
  id: string;
  name: string;                    // "RAG Pipeline Optimization"
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface Branch {
  id: string;
  tree_id: string;
  name: string;                    // "experiment/dpr-training"
  parent_branch_id: string | null; // null = baseline (main)
  is_baseline: boolean;
  status: BranchStatus;

  // Research Context
  hypothesis: string;
  intent: string;
  context_sources: ContextSource[];

  // Configuration (domain-agnostic)
  variables: Variable[];

  created_at: Date;
  updated_at: Date;
}

export interface Run {
  id: string;
  branch_id: string;
  run_number: number;              // Sequential within branch

  // Execution
  status: RunStatus;
  started_at?: Date;
  completed_at?: Date;
  duration_ms?: number;

  // Steps
  steps: ExecutionStep[];

  // Results (domain-agnostic)
  metrics: Metric[];
  artifacts: Artifact[];

  // Overrides for this run
  variable_overrides?: Variable[];
}

// ===== Domain-Agnostic Schema =====

export interface Variable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  value: any;
  description?: string;
  source?: 'user' | 'inherited' | 'suggested';  // Where this value came from
}

export interface Metric {
  name: string;
  value: number;
  unit?: string;
  target?: number;                 // For comparison
  is_primary?: boolean;            // Main metric for ranking
}

export interface ContextSource {
  id: string;
  type: 'paper' | 'experiment' | 'csv' | 'url' | 'code' | 'text';
  name: string;
  content?: string;                // Extracted/uploaded content
  summary?: string;                // AI-generated summary
  insights?: string[];             // Key takeaways
  reference_id?: string;           // e.g., experiment ID
  uploaded_at: Date;
}

// ===== Execution =====

export interface ExecutionStep {
  order: number;
  description: string;
  status: StepStatus;
  output?: string;
  started_at?: Date;
  completed_at?: Date;
}

export interface Artifact {
  id: string;
  run_id: string;
  type: 'log' | 'report' | 'chart' | 'data' | 'code';
  name: string;
  path?: string;
  content?: string | object;
  created_at: Date;
}

// ===== Enums =====

export type BranchStatus = 'draft' | 'approved' | 'running' | 'completed' | 'failed' | 'archived';
export type RunStatus = 'pending' | 'running' | 'completed' | 'failed';
export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';
```

### 6.2 Experiment Config (YAML)

```yaml
# config/experiments/dpr-training.yaml

name: 'experiment/dpr-training'
description: |
  DPR의 in-batch negative training으로 hard query 성능 개선

created_at: '2024-11-28'
status: 'completed'

# Context Sources
context_sources:
  - type: 'paper'
    name: 'dense-passage-retrieval.pdf'
    insights:
      - 'In-batch negatives improve training efficiency'
      - 'Larger batch size correlates with better performance'
  - type: 'experiment'
    name: 'exp-007'
    reference_id: 'exp-007'
    insights:
      - 'Hybrid search helped, but hard queries still weak'
  - type: 'csv'
    name: 'benchmark_queries.csv'
    insights:
      - '40% hard queries with low similarity scores'

# Hypothesis
hypothesis: 'DPR의 in-batch negative training으로 hard query F1 15% 이상 향상'

# Variables (domain-agnostic)
variables:
  - name: 'training_method'
    type: 'string'
    value: 'in_batch_negatives'
    source: 'suggested'
  - name: 'batch_size'
    type: 'number'
    value: 128
    source: 'suggested'
  - name: 'eval_subset'
    type: 'string'
    value: 'hard_queries'
    source: 'suggested'
  - name: 'epochs'
    type: 'number'
    value: 10
    source: 'user'

# Execution Steps
steps:
  - order: 1
    description: '기존 임베딩 모델 백업'
    status: 'completed'
    output: 'Backed up to models/backup/embedding-v1.pt'

  - order: 2
    description: 'In-batch negatives로 재학습'
    status: 'completed'
    output: 'Training completed, final loss: 0.089'

  - order: 3
    description: 'Hard query subset으로 평가'
    status: 'completed'
    output: 'Evaluated on 1,234 hard queries'

  - order: 4
    description: 'Baseline 대비 비교'
    status: 'completed'
    output: '+17.2% F1 improvement'

# Results (domain-agnostic)
metrics:
  - name: 'f1_score'
    value: 0.892
    is_primary: true
  - name: 'precision'
    value: 0.911
  - name: 'recall'
    value: 0.874
  - name: 'latency_ms'
    value: 312
    unit: 'ms'

# Comparison with baseline
comparison:
  baseline_branch: 'main'
  baseline_metrics:
    f1_score: 0.720
    precision: 0.753
    recall: 0.691
  diff:
    f1_score: '+17.2%'
    precision: '+15.8%'
    recall: '+18.3%'
  hypothesis_verified: true

# Artifacts
artifacts:
  - path: 'models/embedding-dpr-v1.pt'
    type: 'created'
  - path: 'config/experiments/dpr-training.yaml'
    type: 'created'

# Metadata
metadata:
  promoted_to_baseline: false
  git_commit: 'abc123def'
  execution_time: '25m 42s'
```

### 6.3 Database Schema (PostgreSQL)

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Research Trees (top-level container)
CREATE TABLE research_trees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Branches (experiments)
CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID REFERENCES research_trees(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  parent_branch_id UUID REFERENCES branches(id),
  is_baseline BOOLEAN DEFAULT FALSE,
  status VARCHAR(50) DEFAULT 'draft',

  hypothesis TEXT,
  intent TEXT,
  context_sources JSONB DEFAULT '[]',
  variables JSONB DEFAULT '[]',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(tree_id, name)
);

-- Runs (individual executions)
CREATE TABLE runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
  run_number INTEGER NOT NULL,

  status VARCHAR(50) DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  steps JSONB DEFAULT '[]',
  metrics JSONB DEFAULT '[]',
  variable_overrides JSONB,

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(branch_id, run_number)
);

-- Artifacts (outputs from runs)
CREATE TABLE artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES runs(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  path VARCHAR(500),
  content JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Context embeddings (for semantic search)
CREATE TABLE context_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(50) NOT NULL,  -- 'paper', 'experiment', etc.
  source_id UUID,
  content TEXT NOT NULL,
  embedding vector(1536),  -- OpenAI text-embedding-3-small
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_branches_tree ON branches(tree_id);
CREATE INDEX idx_branches_parent ON branches(parent_branch_id);
CREATE INDEX idx_branches_baseline ON branches(tree_id) WHERE is_baseline = TRUE;
CREATE INDEX idx_runs_branch ON runs(branch_id);
CREATE INDEX idx_artifacts_run ON artifacts(run_id);
CREATE INDEX idx_context_embeddings ON context_embeddings USING ivfflat (embedding vector_cosine_ops);
```

---

## 7. API Specification

### 7.1 Research Trees

```typescript
// GET /api/research/trees
// List all research trees
Response: {
  trees: ResearchTree[];
  total: number;
}

// POST /api/research/trees
// Create new research tree
Request: {
  name: string;
  description?: string;
}
Response: {
  tree: ResearchTree;
}

// GET /api/research/trees/:id
// Get tree with branches
Response: {
  tree: ResearchTree;
  branches: Branch[];
  baseline: Branch | null;
}
```

### 7.2 Branches

```typescript
// GET /api/research/trees/:treeId/branches
// List branches in tree
Response: {
  branches: Branch[];
}

// POST /api/research/trees/:treeId/branches
// Create new branch
Request: {
  name: string;
  parent_branch_id?: string;
  hypothesis?: string;
  intent?: string;
  context_sources?: ContextSource[];
  variables?: Variable[];
}
Response: {
  branch: Branch;
}

// PATCH /api/research/branches/:id
// Update branch
Request: {
  status?: BranchStatus;
  hypothesis?: string;
  variables?: Variable[];
  // ...
}

// POST /api/research/branches/:id/promote
// Promote branch to baseline
Response: {
  success: boolean;
  new_baseline: Branch;
  previous_baseline: Branch;
}
```

### 7.3 Context Analysis

```typescript
// POST /api/research/analyze-context
// Analyze context and generate plan
Request: {
  sources: ContextSource[];
  intent: string;
  parent_branch_id?: string;  // For inheriting variables
}

Response: {
  analysis: {
    paper_insights: string[];
    experiment_learnings: string[];
    data_characteristics: string[];
  };
  suggested_plan: {
    hypothesis: string;
    variables: Variable[];      // With source annotations
    metrics: string[];
    execution_steps: string[];
  };
}
```

### 7.4 Runs

```typescript
// POST /api/research/branches/:id/runs
// Create and execute a run
Request: {
  variable_overrides?: Variable[];
}
Response: {
  run: Run;
  stream_url: string;  // SSE endpoint
}

// GET /api/research/runs/:id
// Get run status and results
Response: {
  run: Run;
  comparison?: {
    baseline_metrics: Metric[];
    diff: Record<string, string>;
  };
}

// GET /api/research/runs/:id/stream
// SSE stream for execution logs
// Content-Type: text/event-stream
Events:
  - { type: 'step_start', step: number, description: string }
  - { type: 'output', content: string }
  - { type: 'step_complete', step: number, output: string }
  - { type: 'metrics', metrics: Metric[] }
  - { type: 'complete', run: Run }
  - { type: 'error', message: string }
```

### 7.5 Plan Feedback

```typescript
// POST /api/research/branches/:id/feedback
// Send feedback to refine the plan
Request: {
  feedback: string;  // "학습 epoch 수도 변수로 추가해줘"
}
Response: {
  updated_plan: {
    hypothesis: string;
    variables: Variable[];
    execution_steps: string[];
  };
}
```

---

## 8. Implementation Plan

### Phase 0: Foundation (Week 1)

**목표**: Context → Plan 핵심 경험 구현

| Task | Output |
|------|--------|
| DB 스키마 마이그레이션 | `research_trees`, `branches`, `runs` 테이블 |
| `/research` 페이지 | 2-column 레이아웃 (BranchTree + Detail) |
| BranchTree 컴포넌트 | 왼쪽 트리 뷰 |
| ContextSourceInput | Context 업로드/선택 UI |
| `/api/research/analyze-context` | Claude가 context 분석 & plan 생성 |
| GeneratedPlan 컴포넌트 | Plan 표시 + 편집 |

### Phase 1: Execution (Week 2-3)

| Task | Output |
|------|--------|
| Claude Code executor | `lib/claude-executor.ts` |
| Run 생성 API | POST `/api/research/branches/:id/runs` |
| SSE 스트리밍 | 실시간 로그 전송 |
| ExecutePhase 컴포넌트 | Progress + Console UI |
| ExecutionConsole | 터미널 스타일 로그 |

### Phase 2: Comparison & Decision (Week 3-4)

| Task | Output |
|------|--------|
| ResultPhase 컴포넌트 | 결과 + 비교 차트 |
| Metrics comparison | Baseline vs Current 자동 계산 |
| Promote API | POST `/api/research/branches/:id/promote` |
| BaselinePromote UI | 승격 확인 모달 |

### Phase 3: Advanced Context (Week 4-5)

| Task | Output |
|------|--------|
| PDF 파싱 | 논문에서 텍스트 추출 |
| CSV 분석 | 데이터 특성 요약 |
| URL 스크래핑 | 웹 페이지 내용 추출 |
| Code snippet 분석 | 코드 구조 이해 |
| Context embeddings | 시맨틱 검색용 벡터 저장 |

### Phase 4: Polish & Open Source (Week 5-6)

| Task | Output |
|------|--------|
| 에러 핸들링 | 실패 시 복구 로직 |
| 로딩 상태 | Skeleton UI |
| 애니메이션 | Framer Motion |
| 문서화 | README, API docs |
| Docker Compose | 원클릭 설정 |
| CI/CD | GitHub Actions |

### Future Enhancements

#### Electron Wrapper

- 웹 버전 완성 후 Electron으로 래핑
- 네이티브 파일 시스템 접근 개선
- 메뉴바 통합
- 오프라인 실행 지원

#### Multi-Agent Support

- autonomous-researcher의 Agent Swarm 모드 참고
- 복잡한 실험을 여러 Agent로 분리 실행
- Agent Pool 관리 및 모니터링
- 병렬 실행 최적화

#### Experiment Templates

- 자주 사용하는 실험 패턴 템플릿화
- 예시 템플릿:
  - "Embedding Model Comparison"
  - "Chunking Strategy Optimization"
  - "Retrieval Parameter Tuning"
  - "RAG Pipeline A/B Test"
- 커뮤니티 템플릿 공유

#### Visualization Enhancement

- 실험 간 트렌드 차트
- 설정 변경 히스토리 타임라인
- A/B 테스트 결과 시각화
- Branch Tree 인터랙티브 그래프
- Metrics 대시보드

#### Collaboration Features

- Multi-user 지원
- Branch 단위 코멘트
- 실험 결과 공유 링크
- 팀 워크스페이스

---

## 9. Database Setup

### 9.1 Option 1: Docker (Recommended)

```yaml
# docker-compose.yml
version: '3.8'

services:
  postgres:
    image: pgvector/pgvector:pg16
    container_name: agentlab-db
    ports:
      - "5434:5432"
    environment:
      POSTGRES_DB: agentlab
      POSTGRES_USER: agentlab
      POSTGRES_PASSWORD: agentlab_dev
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./scripts/init-db.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U agentlab"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
```

**Start:**
```bash
docker compose up -d
```

### 9.2 Option 2: Homebrew (macOS)

```bash
# Install PostgreSQL and pgvector
brew install postgresql@16
brew install pgvector

# Start PostgreSQL
brew services start postgresql@16

# Create database
createdb agentlab

# Enable pgvector
psql -d agentlab -c "CREATE EXTENSION vector;"
```

### 9.3 Option 3: Supabase (Cloud)

1. Create project at https://supabase.com
2. Enable pgvector:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
3. Copy connection string to `.env`

---

## 10. Deployment

### 10.1 Environment Variables

```bash
# .env.example

# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5434
POSTGRES_USER=agentlab
POSTGRES_PASSWORD=agentlab_dev
POSTGRES_DB=agentlab

# AI
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...

# Embeddings
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
VECTOR_DIMENSIONS=1536

# App
NODE_ENV=development
PORT=3000
```

### 10.2 Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/your-org/agentlab.git
cd agentlab

# 2. Start the database
docker compose up -d

# 3. Install dependencies
pnpm install

# 4. Configure environment
cp .env.example .env
# Edit .env and add your API keys

# 5. Initialize database
pnpm db:migrate

# 6. Start the development server
pnpm dev

# Open http://localhost:3000/research
```

### 10.3 Production Deployment

**Vercel (Frontend)**
```bash
vercel --prod
```

**Database Options:**
- Managed: Supabase, Neon, AWS RDS
- Self-hosted: Docker on VPS

---

## 11. Contributing

### 11.1 Development Setup

```bash
# Fork and clone
git clone https://github.com/your-username/agentlab.git
cd agentlab

# Install dependencies
pnpm install

# Start database
docker compose up -d

# Run development server
pnpm dev

# Run tests
pnpm test
```

### 11.2 Pull Request Process

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### 11.3 Coding Standards

- **TypeScript**: Strict mode enabled
- **Formatting**: Prettier (auto-format on save)
- **Linting**: ESLint with recommended rules
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, etc.)

### 11.4 Open Source Checklist

- [ ] MIT License file
- [ ] Comprehensive README
- [ ] `.env.example` with all variables
- [ ] `docker-compose.yml` for easy setup
- [ ] GitHub Actions for CI/CD
- [ ] Issue templates
- [ ] Contributing guidelines
- [ ] Code of Conduct

---

## Appendix

### A. Terminology

| Term | Definition |
|------|------------|
| **Research Tree** | 하나의 연구 주제를 담는 최상위 컨테이너 |
| **Branch** | 특정 가설을 검증하는 실험 단위 (Git branch와 유사) |
| **Run** | Branch 내 단일 실행 (Git commit과 유사) |
| **Baseline** | 현재 best 설정을 가진 브랜치 (Git main과 유사) |
| **Promote** | Branch를 새 Baseline으로 승격 (Git merge와 유사) |
| **Context Source** | 실험 설계에 참고할 자료 (논문, 이전 실험, 데이터 등) |
| **Variable** | 실험에서 변경 가능한 설정값 (domain-agnostic) |
| **Metric** | 실험 결과로 측정되는 수치 (domain-agnostic) |

### B. FAQ

**Q: AgentLab은 어떤 연구에 사용할 수 있나요?**
A: RAG, LLM, Persistent Memory, ML 모델 튜닝 등 모든 알고리즘 연구에 사용 가능합니다. Domain-agnostic 설계로 Variables와 Metrics를 자유롭게 정의할 수 있습니다.

**Q: Docker가 필수인가요?**
A: 아니요. PostgreSQL을 Homebrew로 설치하거나, Supabase 같은 클라우드 DB를 사용할 수 있습니다.

**Q: Agent 실행은 어떻게 작동하나요?**
A: Claude Code CLI를 subprocess로 실행합니다. 각 실험 단계마다 Claude가 코드를 생성하고 실행하며, 결과를 SSE로 실시간 스트리밍합니다.

**Q: 기존 실험 데이터를 import할 수 있나요?**
A: 네, Migration script를 제공합니다. 기존 experiments 테이블 데이터를 branches로 변환할 수 있습니다.

**Q: Claude Code Max 구독이 필요한가요?**
A: 권장됩니다. Max 구독 시 무제한 실행이 가능하며, 일반 구독은 API 호출 비용이 발생합니다.

### C. Troubleshooting

**Database Connection Failed**
```bash
# Check if PostgreSQL is running
docker compose ps

# Check logs
docker compose logs postgres

# Restart database
docker compose restart postgres
```

**Migration Failed**
```bash
# Reset database (WARNING: deletes all data)
docker compose down -v
docker compose up -d
pnpm db:migrate
```

**Port 5434 already in use**
```bash
# Change port in docker-compose.yml
ports:
  - "5435:5432"  # Use different port

# Update .env
POSTGRES_PORT=5435
```

**Claude Code CLI not found**
```bash
# Install Claude Code globally
npm install -g @anthropic-ai/claude-code

# Verify installation
claude --version
```

### D. References

- [autonomous-researcher](https://github.com/mshumer/autonomous-researcher) - Matt Shumer
- [Claude Code Documentation](https://docs.anthropic.com/claude-code)
- [pgvector](https://github.com/pgvector/pgvector)
- [shadcn/ui](https://ui.shadcn.com)

### E. License

MIT License - see [LICENSE](LICENSE) file for details.

---

**AgentLab** - Context-Aware Agentic Research for AI Developers
