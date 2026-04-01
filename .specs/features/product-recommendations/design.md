# Product Recommendations Engine - Design

**Spec**: `.specs/features/product-recommendations/spec.md`
**Status**: Draft

---

## Architecture Overview

The system follows a **LangGraph StateGraph** pattern: a user's natural language question enters via a Fastify REST endpoint, flows through a multi-node graph workflow that extracts the question, plans the query strategy, generates Cypher, executes it against Neo4j, self-corrects if needed, and produces an analytical prose response with follow-up suggestions.

```mermaid
graph TD
    Client["Client (HTTP)"] -->|POST /recommendations| API["Fastify Server"]
    API --> Factory["Graph Factory"]
    Factory --> Graph["LangGraph StateGraph"]

    subgraph LangGraph Workflow
        EQ["extractQuestion"] --> QP["queryPlanner"]
        QP -->|simple| CG["cypherGenerator"]
        QP -->|complex| CG
        CG --> CE["cypherExecutor"]
        CE -->|error + attempts < 3| CC["cypherCorrection"]
        CC --> CE
        CE -->|multi-step + more steps| CG
        CE -->|success| AR["analyticalResponse"]
    end

    Graph --> EQ
    AR --> API
    CE <-->|Cypher queries| Neo4j["Neo4j Database"]
    EQ & QP & CG & CC & AR <-->|LLM calls| LLM["LLM Provider (OpenRouter/OpenAI)"]
    LLM -.->|traces| LS["LangSmith"]
```

```mermaid
graph LR
    subgraph Neo4j Graph Model
        C["Customer"] -->|PLACED| O["Order"]
        O -->|CONTAINS| P["Product"]
    end
```

---

## Code Reuse Analysis

### Existing Components to Leverage

This is a greenfield project. No existing code to reuse — all components are new.

### Integration Points

| System    | Integration Method                                                               |
| --------- | -------------------------------------------------------------------------------- |
| Neo4j     | `neo4j-driver` v5.x via Bolt protocol (`bolt://localhost:7687`)                  |
| LLM       | `@langchain/openai` ChatOpenAI (or OpenRouter-compatible) with structured output |
| LangSmith | Automatic tracing via `LANGCHAIN_TRACING_V2=true` env var                        |

---

## Components

### Fastify Server

- **Purpose**: Expose the REST API and manage the Neo4j connection lifecycle
- **Location**: `src/server.ts`
- **Interfaces**:
  - `POST /recommendations` — accepts `{ question: string }` (minLength: 3), returns `{ answer: string | null, followUpQuestions: string[], query: string, error?: string }`
- **Dependencies**: Fastify 5.x, Graph Factory
- **Lifecycle**: `onClose` hook gracefully shuts down Neo4j driver

### Entry Point

- **Purpose**: Bootstrap the server and optionally fire a test request
- **Location**: `src/index.ts`
- **Interfaces**:
  - Starts Fastify on port `4000`, host `0.0.0.0`
- **Dependencies**: Server

### Config

- **Purpose**: Centralize environment variable access and defaults
- **Location**: `src/config.ts`
- **Interfaces**:
  - `config.neo4j` — `{ uri, user, password }`
  - `config.llm` — `{ apiKey, model, temperature }`
  - `config.langsmith` — `{ apiKey, project, tracingEnabled }`
- **Dependencies**: Environment variables via `--env-file .env`

### Neo4j Service

- **Purpose**: Manage Neo4j driver connection, execute Cypher queries, and validate queries via EXPLAIN
- **Location**: `src/services/neo4jService.ts`
- **Interfaces**:
  - `query(cypher: string, params?: Record<string, unknown>): Promise<Record<string, unknown>[]>` — execute Cypher and return records as plain objects
  - `validateQuery(cypher: string): Promise<boolean>` — run `EXPLAIN` to check Cypher validity without executing
  - `close(): Promise<void>` — close the driver connection
- **Dependencies**: `neo4j-driver` v5.x
- **Pattern**: Lazy singleton — driver created on first use via `driver.executeQuery()` (handles sessions automatically)

### LLM Service

- **Purpose**: Provide structured LLM output via LangChain's ChatOpenAI with Zod schemas
- **Location**: `src/services/llmService.ts`
- **Interfaces**:
  - `invoke<T>(prompt: string, schema: ZodSchema<T>): Promise<T>` — call LLM with structured output parsing
- **Dependencies**: `@langchain/openai`, `zod`
- **Config**: Model, temperature, and API key from config

### Graph Factory

- **Purpose**: Instantiate the LangGraph StateGraph with all services injected
- **Location**: `src/graph/factory.ts`
- **Interfaces**:
  - `graph` — compiled LangGraph StateGraph, exported for both server and LangGraph CLI
- **Dependencies**: All graph nodes, Neo4j Service, LLM Service

### LangGraph StateGraph

- **Purpose**: Define the workflow as a directed graph with conditional routing
- **Location**: `src/graph/graph.ts`
- **State** (via `Annotation.Root`):

```typescript
const RecommendationState = Annotation.Root({
  // Input
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  question: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),

  // Cypher generation
  query: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  originalQuery: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),

  // Query execution
  dbResults: Annotation<Record<string, unknown>[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),

  // Self-correction
  correctionAttempts: Annotation<number>({
    reducer: (_, y) => y ?? 0,
    default: () => 0,
  }),
  validationError: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  needsCorrection: Annotation<boolean>({
    reducer: (_, y) => y ?? false,
    default: () => false,
  }),

  // Multi-step decomposition
  isMultiStep: Annotation<boolean>({
    reducer: (_, y) => y ?? false,
    default: () => false,
  }),
  subQuestions: Annotation<string[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),
  currentStep: Annotation<number>({
    reducer: (_, y) => y ?? 0,
    default: () => 0,
  }),
  subQueries: Annotation<string[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  subResults: Annotation<Record<string, unknown>[][]>({
    reducer: (x, y) => x.concat([y]),
    default: () => [],
  }),

  // Response
  answer: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
  followUpQuestions: Annotation<string[]>({
    reducer: (_, y) => y ?? [],
    default: () => [],
  }),

  // Error
  error: Annotation<string>({
    reducer: (_, y) => y ?? "",
    default: () => "",
  }),
});
```

- **Edges**:
  - `START → extractQuestion`
  - `extractQuestion → queryPlanner` (if no error) | `extractQuestion → END` (if error)
  - `queryPlanner → cypherGenerator`
  - `cypherGenerator → cypherExecutor`
  - `cypherExecutor → cypherCorrection` (if error + attempts < 3) | `cypherExecutor → cypherGenerator` (if multi-step + more steps) | `cypherExecutor → analyticalResponse` (if success)
  - `cypherCorrection → cypherExecutor`
  - `analyticalResponse → END`

### Graph Nodes

Each node is a pure function `(state) => Partial<State>`.

#### extractQuestionNode

- **Purpose**: Extract the natural language question from input messages
- **Location**: `src/graph/nodes/extractQuestionNode.ts`
- **Logic**: Takes the last human message content, sets `question` in state. If empty/invalid, sets `error`.

#### queryPlannerNode

- **Purpose**: Determine if the question requires a simple single query or multi-step decomposition
- **Location**: `src/graph/nodes/queryPlannerNode.ts`
- **Logic**: LLM analyzes the question against the schema context. Returns `isMultiStep: boolean` and optionally `subQuestions: string[]` for complex queries.
- **Structured Output Schema**: `{ isMultiStep: boolean, subQuestions: string[], reasoning: string }`

#### cypherGeneratorNode

- **Purpose**: Generate a Cypher query from the natural language question (or sub-question)
- **Location**: `src/graph/nodes/cypherGeneratorNode.ts`
- **Logic**: LLM receives the question + full graph schema documentation + business rules and generates a Cypher query. For multi-step, uses `currentStep` to pick the right sub-question.
- **Structured Output Schema**: `{ query: string, explanation: string }`

#### cypherExecutorNode

- **Purpose**: Execute the generated Cypher against Neo4j and handle errors/multi-step flow
- **Location**: `src/graph/nodes/cypherExecutorNode.ts`
- **Logic**:
  1. Validate query via `EXPLAIN`
  2. If invalid → set `needsCorrection: true`, increment `correctionAttempts`
  3. If valid → execute query, store results in `dbResults` (or append to `subResults` for multi-step)
  4. If multi-step and more steps remain → increment `currentStep` (routes back to cypherGenerator)

#### cypherCorrectionNode

- **Purpose**: Auto-fix invalid Cypher queries using the LLM
- **Location**: `src/graph/nodes/cypherCorrectionNode.ts`
- **Logic**: LLM receives the broken query + error message + schema and generates a corrected query. Up to 3 correction attempts per the spec.
- **Structured Output Schema**: `{ correctedQuery: string, explanation: string }`

#### analyticalResponseNode

- **Purpose**: Generate a human-readable analytical response from query results
- **Location**: `src/graph/nodes/analyticalResponseNode.ts`
- **Logic**: LLM receives the original question + Cypher results (or synthesized multi-step results) and generates a prose answer with 2-4 follow-up question suggestions.
- **Structured Output Schema**: `{ answer: string, followUpQuestions: string[] }`

### Prompts

- **Purpose**: Centralize all LLM prompt templates and Zod output schemas
- **Location**: `src/prompts/`
  - `recommendationsContext.ts` — graph schema documentation, business rules, example Cypher patterns
  - `queryAnalyzer.ts` — prompt + schema for query planner
  - `cypherGenerator.ts` — prompt + schema for Cypher generation
  - `cypherCorrection.ts` — prompt + schema for Cypher correction
  - `analyticalResponse.ts` — prompt + schema for prose response generation

### Seed Data

- **Purpose**: Generate and load realistic mock data into Neo4j
- **Location**: `data/`
  - `products.json` — catalog of ~30 products across 5+ categories
  - `seedHelpers.ts` — generates fake customers, orders, relationships using `@faker-js/faker`
  - `seed.ts` — entry point, orchestrates the seeding process
- **Logic**:
  1. Clear database: `MATCH (n) DETACH DELETE n`
  2. Insert products via MERGE (from `products.json`)
  3. Insert ~50 customers via MERGE (faker-generated)
  4. Insert ~200 orders with PLACED relationships (80% paid, 20% refunded)
  5. Insert CONTAINS relationships (1-3 products per order)
  6. Uses `UNWIND` for batch operations

### E2E Tests

- **Purpose**: Verify all analytics scenarios against a real Neo4j instance
- **Location**: `tests/recommendations.e2e.test.ts`
- **Pattern**:
  - `before`: seed database, create Fastify app, call `app.ready()`
  - Tests: use `app.inject()` to POST to `/recommendations`
  - `after`: close Fastify app
  - Uses Node.js built-in `node:test` module
- **Test Cases** (mapped to requirements):
  - REC-01: Top-selling products query
  - REC-02: Refund rate analysis query
  - REC-03: Personalized purchase prediction query
  - REC-04: Revenue distribution query
  - REC-05: Multi-step complex query
  - REC-06: Follow-up questions presence
  - Edge cases: empty question, out-of-domain question, no results

---

## Data Models

### Product (Neo4j Node)

```typescript
interface Product {
  id: string;        // UUID
  name: string;      // e.g., "Wireless Bluetooth Headphones"
  category: string;  // e.g., "Electronics", "Clothing", "Home", "Sports", "Books"
  price: number;     // in cents or decimal (e.g., 99.99)
}
```

### Customer (Neo4j Node)

```typescript
interface Customer {
  id: string;     // UUID
  name: string;   // faker-generated
  email: string;  // faker-generated
}
```

### Order (Neo4j Node)

```typescript
interface Order {
  id: string;                              // UUID
  status: "paid" | "refunded";            // 80/20 distribution
  paymentMethod: "credit_card" | "pix" | "boleto";
  amount: number;                          // total order value
  date: string;                            // ISO date string
}
```

### Relationships

```
(Customer)-[:PLACED { date: string }]->(Order)
(Order)-[:CONTAINS { quantity: number }]->(Product)
```

**Key business rules:**
- Revenue calculations only include orders with `status = "paid"`
- Refund rate = (refunded orders for product / total orders for product) * 100
- Co-purchase patterns use graph traversal: `(c:Customer)-[:PLACED]->(o1:Order)-[:CONTAINS]->(p1:Product)` and same customer's other orders
- Purchase predictions: find customers with similar purchase history, recommend products they bought that the target customer hasn't

---

## Error Handling Strategy

| Error Scenario              | Handling                                               | User Impact                                                |
| --------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| Invalid Cypher generated    | Auto-correction via cypherCorrectionNode (up to 3 attempts) | Transparent — user gets answer after correction            |
| All correction attempts fail| Return error in response with suggestion to rephrase   | `{ answer: null, error: "Could not generate valid query" }` |
| Neo4j connection failure    | Catch in executor, return error response               | `{ answer: null, error: "Database connection error" }`     |
| Empty/short question        | Fastify schema validation (minLength: 3)               | HTTP 400 with validation error                             |
| No results from query       | analyticalResponseNode indicates no data found         | Honest "no data found" answer, not hallucinated response   |
| Out-of-domain question      | LLM detects irrelevance in queryPlanner                | Polite message indicating the question is outside scope    |

---

## Tech Decisions (only non-obvious ones)

| Decision                        | Choice                              | Rationale                                                                                  |
| ------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| Order as a separate node        | `Customer → Order → Product`        | Enables per-order metadata (status, payment, date) vs. direct `Customer → Product` edges   |
| `driver.executeQuery()` over sessions | Modern neo4j-driver 5.x API   | Auto-manages sessions, retries, and bookmarks — less boilerplate than manual session.run()  |
| Structured output via Zod       | `withStructuredOutput(zodSchema)`   | Type-safe LLM responses, no manual JSON parsing or validation                              |
| Node.js built-in test runner    | `node:test` + `node:assert`        | Zero dependencies, native ESM support, sufficient for E2E tests                            |
| Products in JSON, customers via faker | Hybrid seed strategy          | Fixed products ensure predictable test assertions; random customers add realistic volume    |
| 3 correction attempts           | Spec requirement                    | Balances self-healing capability vs. latency — most fixable queries resolve in 1-2 attempts |

---

## Project File Structure

```
ai-product-recommendations/
├── src/
│   ├── index.ts                          # Entry point
│   ├── server.ts                         # Fastify app + /recommendations endpoint
│   ├── config.ts                         # Environment config
│   ├── graph/
│   │   ├── factory.ts                    # Graph + services instantiation
│   │   ├── graph.ts                      # StateGraph definition
│   │   └── nodes/
│   │       ├── extractQuestionNode.ts
│   │       ├── queryPlannerNode.ts
│   │       ├── cypherGeneratorNode.ts
│   │       ├── cypherExecutorNode.ts
│   │       ├── cypherCorrectionNode.ts
│   │       └── analyticalResponseNode.ts
│   ├── services/
│   │   ├── neo4jService.ts
│   │   └── llmService.ts
│   └── prompts/
│       ├── recommendationsContext.ts
│       ├── queryAnalyzer.ts
│       ├── cypherGenerator.ts
│       ├── cypherCorrection.ts
│       └── analyticalResponse.ts
├── data/
│   ├── products.json
│   ├── seed.ts
│   └── seedHelpers.ts
├── tests/
│   └── recommendations.e2e.test.ts
├── docker-compose.yaml
├── langgraph.json
├── package.json
├── tsconfig.json
├── .env.example
├── .editorconfig
└── .gitignore
```
