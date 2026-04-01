# Roadmap

**Current Milestone:** M1 - Core Analytics Engine
**Status:** Planning

---

## M1 - Core Analytics Engine

**Goal:** A working API that answers natural language questions about products, sales, refunds, and purchase predictions using a Neo4j graph and LLM-powered Cypher generation.
**Target:** Feature-complete with passing E2E tests

### Features

**Infrastructure & Data Layer** - PLANNED

- Docker Compose for Neo4j with APOC plugin
- Graph data model (Product, Customer, Order nodes + relationships)
- Seed scripts with realistic mock data (products, customers, orders)
- Database cleanup and re-seeding support

**LangGraph Analytics Workflow** - PLANNED

- Question extraction from user input
- Query complexity analysis (simple vs. multi-step)
- Cypher query generation with schema-aware prompts
- Cypher execution with self-correction (auto-fix invalid queries)
- Multi-step query decomposition and result synthesis
- Analytical prose response generation with follow-up suggestions

**REST API** - PLANNED

- Fastify server with `/recommendations` POST endpoint
- Structured request/response schema (question in, answer + follow-ups out)
- Graceful Neo4j connection lifecycle

**Observability** - PLANNED

- LangSmith tracing for all LLM calls
- LangGraph workflow visualization
- Chat Studio integration for prompt testing

**E2E Test Suite** - PLANNED

- Automated seed -> server -> test lifecycle
- Top-selling products queries
- Refund rate analysis queries
- Personalized purchase prediction queries
- Edge cases (empty results, invalid questions, follow-ups)

---

## Future Considerations

- Batch analytics (scheduled reports)
- Product affinity / "frequently bought together" recommendations
- Customer segmentation by purchase patterns
- Export analytics to CSV/JSON
- Multi-tenant support
