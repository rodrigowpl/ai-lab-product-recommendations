# Product Recommendations Engine - Tasks

**Design**: `.specs/features/product-recommendations/design.md`
**Status**: Draft

---

## Execution Plan

### Phase 1: Foundation (Sequential)

Project scaffolding and infrastructure — everything else depends on this.

```
T1 → T2 → T3 → T4
```

### Phase 2: Services & Data (Parallel OK)

After infrastructure is up, services and seed data can be built independently.

```
       ┌→ T5 ─┐
T4 ────┤      ├──→ T8
       ├→ T6 ─┤
       └→ T7 ─┘
```

### Phase 3: Prompts & Graph Nodes (Parallel OK)

With services ready, all prompt templates and graph nodes can be built in parallel.

```
        ┌→ T8  ─┐
        ├→ T9  ─┤
T5,T6 ──┼→ T10 ─┼──→ T14
        ├→ T11 ─┤
        ├→ T12 ─┤
        └→ T13 ─┘
```

### Phase 4: Graph Assembly (Sequential)

Wire all nodes into the StateGraph and expose via API.

```
T14 → T15 → T16
```

### Phase 5: Testing (Sequential)

```
T16 → T17
```

---

## Task Breakdown

### T1: Create project configuration files

**What**: Set up `tsconfig.json`, `package.json` with all dependencies and scripts, `.env.example`, `.gitignore`, `.editorconfig`
**Where**: Project root
**Depends on**: None
**Requirement**: NFR-13, NFR-14, NFR-15

**Done when**:

- [ ] `package.json` has correct `"type": "module"`, all dependencies listed, and all npm scripts (`dev`, `start`, `test`, `test:e2e`, `seed`, `docker:infra:up`, `docker:infra:down`, `docker:infra:cleanup`, `docker:infra:logs`)
- [ ] `tsconfig.json` targets ES2022, ESNext modules, bundler resolution, strict mode
- [ ] `.env.example` documents all required env vars (Neo4j, LLM, LangSmith)
- [ ] No TypeScript config errors

**Verify**:
```bash
node -e "import('./package.json', { assert: { type: 'json' } }).then(p => console.log(p.default.type))"
# Expected: "module"
```

**Commit**: `chore: scaffold project configuration`

---

### T2: Create Docker Compose for Neo4j

**What**: Create `docker-compose.yaml` with Neo4j 5.x Community Edition, APOC plugin, volumes, and port mappings
**Where**: `docker-compose.yaml`
**Depends on**: T1
**Requirement**: NFR-01, NFR-02

**Done when**:

- [ ] Neo4j service defined with ports 7474 (browser) and 7687 (bolt)
- [ ] APOC plugin enabled
- [ ] Persistent volumes for data, logs, plugins, import
- [ ] Default auth: `neo4j/password`
- [ ] `docker compose up -d` starts Neo4j successfully

**Verify**:
```bash
docker compose up -d && sleep 5 && curl -s http://localhost:7474 | head -1
# Expected: Neo4j browser responds
docker compose down
```

**Commit**: `infra: add docker-compose with Neo4j`

---

### T3: Create config module

**What**: Centralize all environment variable access with typed config object
**Where**: `src/config.ts`
**Depends on**: T1
**Requirement**: NFR-15

**Done when**:

- [ ] Exports `config` object with `neo4j`, `llm`, and `langsmith` sections
- [ ] Reads from `process.env` (loaded via `--env-file`)
- [ ] Sensible defaults for Neo4j local connection
- [ ] No TypeScript errors

**Verify**:
```bash
node --env-file .env -e "import('./src/config.ts').then(c => console.log(Object.keys(c.config)))"
# Expected: ['neo4j', 'llm', 'langsmith']
```

**Commit**: `feat: add config module`

---

### T4: Install dependencies

**What**: Run `npm install` / `yarn install` to install all dependencies from T1's package.json
**Where**: Project root
**Depends on**: T1

**Done when**:

- [ ] All dependencies installed without errors
- [ ] Lock file generated
- [ ] `node_modules` exists

**Verify**:
```bash
yarn install && ls node_modules/@langchain/langgraph
# Expected: directory listing
```

**Commit**: N/A (lock file updated in T1 commit)

---

### T5: Create Neo4j Service

**What**: Implement Neo4j driver wrapper with `query()`, `validateQuery()`, and `close()` methods
**Where**: `src/services/neo4jService.ts`
**Depends on**: T3
**Requirement**: REC-01 through REC-07 (all queries go through this)

**Done when**:

- [ ] `query(cypher, params?)` executes Cypher via `driver.executeQuery()` and returns plain objects
- [ ] `validateQuery(cypher)` runs `EXPLAIN` and returns boolean
- [ ] `close()` shuts down the driver
- [ ] Lazy singleton pattern — driver created on first call
- [ ] No TypeScript errors

**Verify**:
```bash
docker compose up -d && node --env-file .env -e "
  import { Neo4jService } from './src/services/neo4jService.ts';
  const svc = new Neo4jService();
  const r = await svc.query('RETURN 1 AS n');
  console.log(r);
  await svc.close();
"
# Expected: [{ n: 1 }]
```

**Commit**: `feat: add Neo4j service`

---

### T6: Create LLM Service

**What**: Implement LLM wrapper using ChatOpenAI with structured output via Zod schemas
**Where**: `src/services/llmService.ts`
**Depends on**: T3
**Requirement**: REC-01 through REC-06 (all LLM calls go through this)

**Done when**:

- [ ] `invoke<T>(messages, schema)` calls ChatOpenAI with `withStructuredOutput(schema)` and returns typed result
- [ ] Configurable model, temperature, API key from config
- [ ] LangSmith tracing enabled when env vars are set
- [ ] No TypeScript errors

**Verify**:
```bash
node --env-file .env -e "
  import { LlmService } from './src/services/llmService.ts';
  import { z } from 'zod';
  const svc = new LlmService();
  const r = await svc.invoke('Say hello', z.object({ message: z.string() }));
  console.log(r);
"
# Expected: { message: "Hello!" } (or similar)
```

**Commit**: `feat: add LLM service`

---

### T7: Create seed data and scripts

**What**: Create `products.json` catalog, `seedHelpers.ts` with faker-based data generation, and `seed.ts` entry point
**Where**: `data/products.json`, `data/seedHelpers.ts`, `data/seed.ts`
**Depends on**: T5
**Requirement**: NFR-03, NFR-04, NFR-05, NFR-06

**Done when**:

- [ ] `products.json` contains ~30 products across 5+ categories with id, name, category, price
- [ ] `seedHelpers.ts` generates ~50 customers (faker), ~200 orders (80% paid, 20% refunded), PLACED and CONTAINS relationships
- [ ] Uses MERGE for idempotent inserts and UNWIND for batch operations
- [ ] `seed.ts` clears DB then runs full seed
- [ ] `npm run seed` populates the database successfully

**Verify**:
```bash
docker compose up -d && node --env-file .env data/seed.ts && node --env-file .env -e "
  import { Neo4jService } from './src/services/neo4jService.ts';
  const svc = new Neo4jService();
  const products = await svc.query('MATCH (p:Product) RETURN count(p) AS count');
  const customers = await svc.query('MATCH (c:Customer) RETURN count(c) AS count');
  const orders = await svc.query('MATCH (o:Order) RETURN count(o) AS count');
  console.log({ products, customers, orders });
  await svc.close();
"
# Expected: { products: [{ count: ~30 }], customers: [{ count: ~50 }], orders: [{ count: ~200 }] }
```

**Commit**: `feat: add seed data and scripts`

---

### T8: Create recommendations context prompt

**What**: Define the graph schema documentation, business rules, and example Cypher patterns that all prompts reference
**Where**: `src/prompts/recommendationsContext.ts`
**Depends on**: T7 (needs to know the exact data model)
**Requirement**: REC-01 through REC-07

**Done when**:

- [ ] Exports graph schema description (nodes, relationships, properties)
- [ ] Documents business rules (paid vs refunded, revenue calculation, refund rate formula)
- [ ] Includes 4-5 example Cypher patterns (top sellers, refund rates, revenue, co-purchase)
- [ ] No TypeScript errors

**Commit**: `feat: add recommendations context prompt`

---

### T9: Create query analyzer prompt [P]

**What**: Define the prompt template and Zod schema for the queryPlanner node
**Where**: `src/prompts/queryAnalyzer.ts`
**Depends on**: T8
**Requirement**: REC-05

**Done when**:

- [ ] Exports prompt template that asks LLM to classify query complexity
- [ ] Exports Zod schema: `{ isMultiStep: boolean, subQuestions: string[], reasoning: string }`
- [ ] No TypeScript errors

**Commit**: `feat: add query analyzer prompt`

---

### T10: Create Cypher generator prompt [P]

**What**: Define the prompt template and Zod schema for Cypher query generation
**Where**: `src/prompts/cypherGenerator.ts`
**Depends on**: T8
**Requirement**: REC-01, REC-02, REC-03, REC-04

**Done when**:

- [ ] Exports prompt template that includes full schema context and asks for Cypher
- [ ] Exports Zod schema: `{ query: string, explanation: string }`
- [ ] No TypeScript errors

**Commit**: `feat: add Cypher generator prompt`

---

### T11: Create Cypher correction prompt [P]

**What**: Define the prompt template and Zod schema for auto-fixing broken Cypher
**Where**: `src/prompts/cypherCorrection.ts`
**Depends on**: T8
**Requirement**: REC-01 AC4

**Done when**:

- [ ] Exports prompt template that receives broken query + error + schema and returns fixed query
- [ ] Exports Zod schema: `{ correctedQuery: string, explanation: string }`
- [ ] No TypeScript errors

**Commit**: `feat: add Cypher correction prompt`

---

### T12: Create analytical response prompt [P]

**What**: Define the prompt template and Zod schema for generating prose answers with follow-ups
**Where**: `src/prompts/analyticalResponse.ts`
**Depends on**: T8
**Requirement**: REC-06

**Done when**:

- [ ] Exports prompt template that receives question + query results and generates analytical prose
- [ ] Exports Zod schema: `{ answer: string, followUpQuestions: string[] }`
- [ ] Follow-up questions instruction: generate 2-4 relevant follow-ups
- [ ] No TypeScript errors

**Commit**: `feat: add analytical response prompt`

---

### T13: Create graph state definition [P]

**What**: Define the LangGraph Annotation.Root state schema with all fields and reducers
**Where**: `src/graph/graph.ts`
**Depends on**: T6
**Requirement**: All REC-*

**Done when**:

- [ ] `RecommendationState` exported using `Annotation.Root` with all fields from design
- [ ] Reducers correctly defined (replace-last for scalars, concat for arrays)
- [ ] All types are correct
- [ ] No TypeScript errors

**Commit**: `feat: add LangGraph state definition`

---

### T14: Create graph nodes

**What**: Implement all 6 graph node functions: extractQuestion, queryPlanner, cypherGenerator, cypherExecutor, cypherCorrection, analyticalResponse
**Where**: `src/graph/nodes/` (one file per node)
**Depends on**: T5, T6, T9, T10, T11, T12, T13
**Requirement**: REC-01 through REC-06

**Sub-tasks** (each is one file, can be done sequentially):

**T14a: extractQuestionNode.ts**
- Extracts question text from the last human message
- Sets `error` if empty/invalid

**T14b: queryPlannerNode.ts**
- Calls LLM with query analyzer prompt
- Sets `isMultiStep` and `subQuestions`

**T14c: cypherGeneratorNode.ts**
- Calls LLM with Cypher generator prompt
- For multi-step, uses `currentStep` to pick sub-question
- Sets `query` and `originalQuery`

**T14d: cypherExecutorNode.ts**
- Validates query via `EXPLAIN`, then executes
- On error: sets `needsCorrection`, increments `correctionAttempts`
- On multi-step success: appends to `subResults`, increments `currentStep`
- On final success: sets `dbResults`

**T14e: cypherCorrectionNode.ts**
- Calls LLM with correction prompt (broken query + error)
- Updates `query` with corrected version

**T14f: analyticalResponseNode.ts**
- Calls LLM with results to generate prose answer
- Sets `answer` and `followUpQuestions`

**Done when**:

- [ ] All 6 node files export a function `(state) => Partial<State>`
- [ ] Each node uses the correct prompt and service
- [ ] No TypeScript errors

**Verify**: Verified via T16 (integration) and T17 (E2E tests)

**Commit**: `feat: add LangGraph nodes`

---

### T15: Assemble StateGraph and create factory

**What**: Wire all nodes into the StateGraph with conditional edges, create factory that instantiates graph + services
**Where**: `src/graph/graph.ts` (add edges), `src/graph/factory.ts`
**Depends on**: T13, T14
**Requirement**: All REC-*

**Done when**:

- [ ] StateGraph has all 6 nodes added
- [ ] Conditional edges: extractQuestion → END (on error), cypherExecutor → cypherCorrection (on error + attempts < 3), cypherExecutor → cypherGenerator (multi-step), cypherExecutor → analyticalResponse (success)
- [ ] Factory exports compiled `graph` for both server and LangGraph CLI
- [ ] `langgraph.json` points to factory export
- [ ] No TypeScript errors

**Commit**: `feat: assemble LangGraph workflow`

---

### T16: Create Fastify server and entry point

**What**: Implement Fastify server with `/recommendations` POST endpoint and main entry point
**Where**: `src/server.ts`, `src/index.ts`
**Depends on**: T15
**Requirement**: NFR-13, NFR-14

**Done when**:

- [ ] `POST /recommendations` accepts `{ question: string }` (minLength: 3)
- [ ] Returns `{ answer, followUpQuestions, query, error? }`
- [ ] `onClose` hook closes Neo4j connection
- [ ] Server starts on port 4000, host 0.0.0.0
- [ ] `npm run dev` starts the server successfully

**Verify**:
```bash
npm run dev &
sleep 3
curl -s -X POST http://localhost:4000/recommendations \
  -H "Content-Type: application/json" \
  -d '{"question": "What are the top-selling products?"}' | jq .answer
# Expected: Non-null string with product ranking
kill %1
```

**Commit**: `feat: add Fastify server with recommendations endpoint`

---

### T17: Create E2E tests

**What**: Implement full E2E test suite using Node.js built-in test runner
**Where**: `tests/recommendations.e2e.test.ts`
**Depends on**: T16
**Requirement**: NFR-07, NFR-08, NFR-09, NFR-10, REC-01 through REC-06

**Test cases**:

1. **Top-selling products** (REC-01): Ask "What are the top-selling products?" → verify answer contains product names and ranking
2. **Refund rate analysis** (REC-02): Ask "Which products have the highest refund rate?" → verify answer contains percentages
3. **Purchase predictions** (REC-03): Ask "What will customer [name] likely buy next?" → verify answer contains product suggestions
4. **Revenue distribution** (REC-04): Ask "What is the revenue distribution by product?" → verify answer contains revenue/percentages
5. **Multi-step query** (REC-05): Ask "Which products have high sales but also high refund rates?" → verify synthesized answer
6. **Follow-up questions** (REC-06): Verify all responses include `followUpQuestions` array with 2-4 entries
7. **Edge: empty question** → verify HTTP 400
8. **Edge: out-of-domain question** → verify graceful "outside scope" answer
9. **Edge: no results scenario** → verify "no data found" response

**Done when**:

- [ ] `before`: seeds database, creates Fastify app, calls `app.ready()`
- [ ] `after`: closes Fastify app
- [ ] All 9 test cases use `app.inject()` to POST
- [ ] All assertions check HTTP 200 (or 400 for invalid), answer content, followUpQuestions array
- [ ] `npm run test:e2e` passes all tests

**Verify**:
```bash
docker compose up -d && npm run test:e2e
# Expected: 9 tests passing
```

**Commit**: `test: add E2E test suite for recommendations`

---

## Parallel Execution Map

```
Phase 1 (Sequential):
  T1 ──→ T2
  T1 ──→ T3
  T1 ──→ T4

Phase 2 (Parallel, after T3+T4):
  ├── T5 (Neo4j Service)
  ├── T6 (LLM Service)
  └── T7 (Seed Data, after T5)

Phase 3 (Parallel, after T5+T6+T7):
  ├── T8 (Context Prompt)
  │   ├── T9  [P] (Query Analyzer Prompt)
  │   ├── T10 [P] (Cypher Generator Prompt)
  │   ├── T11 [P] (Cypher Correction Prompt)
  │   └── T12 [P] (Analytical Response Prompt)
  └── T13 [P] (Graph State)

Phase 4 (Sequential, after T9-T13):
  T14 (All Graph Nodes) ──→ T15 (Graph Assembly)

Phase 5 (Sequential, after T15):
  T16 (Server) ──→ T17 (E2E Tests)
```

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Project config files | Config files | OK (cohesive setup) |
| T2: Docker Compose | 1 file | Granular |
| T3: Config module | 1 file | Granular |
| T4: Install deps | 1 command | Granular |
| T5: Neo4j Service | 1 service | Granular |
| T6: LLM Service | 1 service | Granular |
| T7: Seed data + scripts | 3 files (cohesive) | OK |
| T8: Context prompt | 1 file | Granular |
| T9: Query analyzer prompt | 1 file | Granular |
| T10: Cypher generator prompt | 1 file | Granular |
| T11: Cypher correction prompt | 1 file | Granular |
| T12: Analytical response prompt | 1 file | Granular |
| T13: Graph state definition | 1 file | Granular |
| T14: Graph nodes | 6 files (sub-tasked) | OK (sub-tasks are granular) |
| T15: Graph assembly + factory | 2 files | OK (tightly coupled) |
| T16: Server + entry point | 2 files | OK (tightly coupled) |
| T17: E2E tests | 1 file | Granular |

---

## Requirement Coverage

| Requirement | Tasks |
| ----------- | ----- |
| REC-01 (Top-Selling) | T5, T8, T10, T14c, T14d, T14f, T17 |
| REC-02 (Refund Rate) | T5, T8, T10, T14c, T14d, T14f, T17 |
| REC-03 (Predictions) | T5, T8, T10, T14c, T14d, T14f, T17 |
| REC-04 (Revenue) | T5, T8, T10, T14c, T14d, T14f, T17 |
| REC-05 (Multi-Step) | T9, T14b, T14c, T14d, T17 |
| REC-06 (Follow-Ups) | T12, T14f, T17 |
| REC-07 (Co-Purchase) | T8, T10, T14c (covered by Cypher generation) |

**Coverage**: 7/7 requirements mapped (0 unmapped)
