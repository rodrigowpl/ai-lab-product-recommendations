# AI Product Recommendations

**Vision:** An AI-powered analytics engine that transforms raw e-commerce transaction data into actionable product intelligence — from sales trends and refund analysis to personalized purchase predictions.
**For:** Business analysts, product managers, and e-commerce operators who need data-driven product insights.
**Solves:** Extracting meaningful product intelligence from transactional data without manual SQL/Cypher expertise — users ask natural language questions and get analytical answers.

## Goals

- Enable natural language querying over product, customer, and order data stored in a graph database
- Surface top-selling products, high-refund-rate products, and personalized purchase predictions
- Provide accurate, LLM-generated analytical responses backed by real graph queries
- Achieve full E2E test coverage for all core recommendation scenarios

## Tech Stack

**Core:**

- Language: TypeScript (ES2022+, native ESM)
- Runtime: Node.js >= 22
- Database: Neo4j 5.x (Community Edition, via Docker)
- Web Framework: Fastify 5.x

**Key dependencies:**

- LangChain + LangGraph (graph-based LLM workflow orchestration)
- LangSmith (observability, tracing, prompt testing via Chat Studio)
- neo4j-driver (Bolt protocol client)
- @faker-js/faker (seed data generation)

## Scope

**v1 includes:**

- Neo4j graph model for Products, Customers, Orders, and relationships
- Docker Compose setup for local Neo4j instance
- Seed scripts with realistic mock data (products, customers, orders with statuses)
- LangGraph workflow: question extraction -> Cypher generation -> execution -> analytical response
- Self-correcting Cypher (auto-fix invalid queries)
- Multi-step query decomposition for complex questions
- REST API endpoint for natural language product queries
- E2E tests covering all core analytics scenarios (real DB, no mocks)
- LangSmith integration for tracing and observability

**Explicitly out of scope:**

- Frontend / UI (API-only)
- Authentication / authorization
- Real-time streaming or webhooks
- Production deployment (local development only for v1)
- Integration with real e-commerce platforms (uses synthetic data)
- Collaborative filtering or ML model training (uses graph patterns + LLM reasoning)
