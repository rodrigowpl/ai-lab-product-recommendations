# Product Recommendations Engine - Specification

## Problem Statement

E-commerce teams need actionable product intelligence — which products sell most, which have alarming refund rates, and what a specific customer is likely to buy next — but extracting these insights requires writing complex graph queries manually. This project enables natural language questions over a product-customer-order graph, returning LLM-generated analytical answers backed by real Cypher queries.

## Goals

- [ ] Users can ask natural language questions and receive accurate, data-backed analytical answers about products, sales, and customer behavior
- [ ] System surfaces top-selling products, refund-rate rankings, and personalized purchase predictions without manual query writing
- [ ] All core analytics scenarios are covered by E2E tests running against a real Neo4j instance
- [ ] Full LangSmith observability for all LLM interactions and workflow steps

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature                          | Reason                                                    |
| -------------------------------- | --------------------------------------------------------- |
| Frontend / UI                    | API-only for v1; consumers build their own UI             |
| Auth / multi-tenancy             | Single-user local development scope                       |
| Real e-commerce platform integrations | Uses synthetic seed data; real integrations are a future milestone |
| ML model training                | Uses graph patterns + LLM reasoning, not trained models   |
| Real-time streaming              | Batch/on-demand queries only for v1                       |

---

## User Stories

### P1: Top-Selling Products Analysis - MVP

**User Story**: As a product analyst, I want to ask which products sell the most so that I can identify high-performing inventory.

**Why P1**: Core analytics capability — the most common product intelligence question.

**Acceptance Criteria**:

1. WHEN user asks "What are the top-selling products?" THEN system SHALL return a ranked list of products ordered by total units sold, including product name and sales count
2. WHEN user asks about top sellers with a filter (e.g., "top-selling electronics") THEN system SHALL generate a Cypher query scoped to the relevant product category
3. WHEN no sales data exists THEN system SHALL return a clear message indicating no sales records were found
4. WHEN the generated Cypher query is invalid THEN system SHALL auto-correct and retry (up to 3 attempt)

**Independent Test**: Seed DB with known product/order data -> POST question -> verify response contains expected top products in correct order

---

### P1: Refund Rate Analysis - MVP

**User Story**: As a product manager, I want to know which products have the highest refund percentage so that I can investigate quality or satisfaction issues.

**Why P1**: Directly requested core capability — refund analysis is a key business signal.

**Acceptance Criteria**:

1. WHEN user asks "Which products have the highest refund rate?" THEN system SHALL return products ranked by refund percentage, showing refund count, total orders, and percentage
2. WHEN user asks about refunds for a specific product THEN system SHALL return that product's refund stats (count, rate, total revenue lost)
3. WHEN a product has zero refunds THEN system SHALL include it with 0% refund rate (not omit it)
4. WHEN calculating refund rate THEN system SHALL use formula: (refunded orders / total orders) * 100

**Independent Test**: Seed DB with products having known refund ratios -> POST question -> verify percentages match expected values

---

### P1: Personalized Purchase Predictions - MVP

**User Story**: As a marketing analyst, I want to know what products a specific customer is likely to buy next, based on their order history and similar customers' behavior, so that I can create targeted campaigns.

**Why P1**: Core differentiator — the AI-powered recommendation capability.

**Acceptance Criteria**:

1. WHEN user asks "What will customer X likely buy next?" THEN system SHALL analyze the customer's purchase history and similar customers' patterns to suggest products
2. WHEN generating predictions THEN system SHALL use graph-based co-purchase patterns (customers who bought A also bought B) as the primary signal
3. WHEN the customer has no order history THEN system SHALL return a message indicating insufficient data for predictions and suggest popular products instead
4. WHEN the customer has already purchased a suggested product THEN system SHALL exclude it from recommendations

**Independent Test**: Seed DB with customers sharing overlapping purchases -> POST question for a specific customer -> verify suggested products are ones bought by similar customers but not by the target customer

---

### P1: Revenue Distribution Analysis - MVP

**User Story**: As a business analyst, I want to understand revenue distribution across products so that I can identify revenue concentration risks.

**Why P1**: Essential for understanding business health alongside sales volume.

**Acceptance Criteria**:

1. WHEN user asks "What is the revenue distribution by product?" THEN system SHALL return each product with its total revenue and percentage of overall revenue
2. WHEN calculating revenue THEN system SHALL only include orders with status "paid" (exclude refunded)
3. WHEN user asks about revenue by payment method THEN system SHALL break down revenue by payment method (e.g., credit_card, pix, boleto)

**Independent Test**: Seed DB with known order amounts -> POST question -> verify revenue totals and percentages match expected calculations

---

### P2: Multi-Step Complex Queries

**User Story**: As an analyst, I want to ask complex questions that require multiple data points so that I can get synthesized insights without running multiple queries.

**Why P2**: Enhances analytical depth but core insights work with simple queries.

**Acceptance Criteria**:

1. WHEN user asks a complex question (e.g., "Which products have high sales but also high refund rates?") THEN system SHALL decompose into sub-queries, execute each, and synthesize results
2. WHEN decomposing a question THEN system SHALL identify the minimum number of sub-queries needed
3. WHEN sub-query results are combined THEN system SHALL present a coherent analytical answer, not raw data dumps

**Independent Test**: POST a complex multi-faceted question -> verify response references data from multiple analytical dimensions

---

### P2: Follow-Up Question Suggestions

**User Story**: As a user, I want the system to suggest relevant follow-up questions so that I can explore data without knowing what to ask next.

**Why P2**: Improves discoverability but not required for core functionality.

**Acceptance Criteria**:

1. WHEN system returns an answer THEN system SHALL also return 2-4 relevant follow-up questions
2. WHEN generating follow-ups THEN system SHALL base them on the current query context and available data relationships
3. WHEN user asks a follow-up question THEN system SHALL treat it as a new independent query (stateless)

**Independent Test**: POST any analytics question -> verify response includes followUpQuestions array with 2-4 entries

---

### P3: Product Affinity / Co-Purchase Patterns

**User Story**: As a merchandising analyst, I want to know which products are frequently bought together so that I can create bundles and cross-sell campaigns.

**Why P3**: Valuable insight but can be derived from the graph without dedicated logic in v1.

**Acceptance Criteria**:

1. WHEN user asks "Which products are frequently bought together?" THEN system SHALL identify co-purchase patterns using graph traversal (customers who bought A also bought B)
2. WHEN returning co-purchase pairs THEN system SHALL include the count of shared customers and sort by frequency

**Independent Test**: Seed DB with overlapping customer purchases -> POST question -> verify pairs and counts match expected patterns

---

## Edge Cases

- WHEN user sends an empty or very short question (< 3 chars) THEN system SHALL return a validation error with a helpful message
- WHEN user asks a question unrelated to products/sales/customers THEN system SHALL respond indicating the query is outside the system's domain
- WHEN Neo4j connection fails THEN system SHALL return a clear error response (not crash)
- WHEN the LLM generates a Cypher query that returns no results THEN system SHALL indicate "no data found" rather than hallucinating an answer
- WHEN the self-correction attempt also fails THEN system SHALL return the original error with a message suggesting the user rephrase the question
- WHEN seed data includes edge values (zero-price orders, single-item customers) THEN system SHALL handle them gracefully in calculations

---

## Requirement Traceability

| Requirement ID | Story                                  | Phase  | Status  |
| -------------- | -------------------------------------- | ------ | ------- |
| REC-01         | P1: Top-Selling Products Analysis      | Design | Pending |
| REC-02         | P1: Refund Rate Analysis               | Design | Pending |
| REC-03         | P1: Personalized Purchase Predictions  | Design | Pending |
| REC-04         | P1: Revenue Distribution Analysis      | Design | Pending |
| REC-05         | P2: Multi-Step Complex Queries         | Design | Pending |
| REC-06         | P2: Follow-Up Question Suggestions     | Design | Pending |
| REC-07         | P3: Product Affinity / Co-Purchase     | -      | Pending |

**Coverage:** 7 total, 0 mapped to tasks, 7 unmapped

---

## Non-Functional Requirements

### Infrastructure

- **NFR-01**: Neo4j runs locally via Docker Compose with APOC plugin enabled
- **NFR-02**: Single `docker compose up` brings the full database infrastructure online
- **NFR-03**: Seed scripts are idempotent — can be re-run without duplicating data (MERGE-based)

### Data Model (Neo4j Graph)

- **NFR-04**: Nodes: `Product` (id, name, category, price), `Customer` (id, name, email), `Order` (id, status, paymentMethod, amount, date)
- **NFR-05**: Relationships: `Customer -[PLACED]-> Order`, `Order -[CONTAINS]-> Product`, `Order` has status: "paid" | "refunded"
- **NFR-06**: Seed data: ~30 products across 5+ categories, ~50 customers, ~200 orders with realistic distribution (80% paid, 20% refunded)

### Testing

- **NFR-07**: E2E tests use Node.js built-in test runner (no external test framework)
- **NFR-08**: Tests seed a fresh database before the suite, run the Fastify server in-process, and use `app.inject()` for HTTP calls
- **NFR-09**: No mocks — all tests run against the real Neo4j instance
- **NFR-10**: Tests clean up after themselves (database state is reset per suite)

### Observability

- **NFR-11**: All LLM calls are traced via LangSmith with project-level grouping
- **NFR-12**: LangGraph workflow is compatible with LangGraph CLI serve for Chat Studio testing

### Developer Experience

- **NFR-13**: Native ESM (`"type": "module"`) with `--env-file .env` for config
- **NFR-14**: npm scripts for all common operations: `dev`, `start`, `test`, `seed`, `docker:infra:up/down/cleanup`
- **NFR-15**: `.env.example` documents all required environment variables

---

## Success Criteria

- [ ] User can ask "What are the top-selling products?" and get a correct, ranked answer
- [ ] User can ask "Which products have the highest refund rate?" and get accurate percentages
- [ ] User can ask "What will customer X likely buy next?" and get relevant, non-duplicate recommendations
- [ ] All E2E tests pass against a seeded Neo4j instance with no mocks
- [ ] LLM calls are visible in LangSmith with full trace data
- [ ] A new developer can `docker compose up`, `npm run seed`, `npm test` and have everything working
