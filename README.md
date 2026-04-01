# AI Product Recommendations

An intelligent recommendation system that uses LLMs and a Neo4j graph database to answer natural language product analytics questions. Built on a **LangGraph** agentic framework, it processes queries through multiple AI-powered nodes to generate Cypher queries, execute them with self-correction, and provide analytical responses.

## How It Works

The system is a LangGraph state machine that processes natural language questions through a multi-node workflow:

```
START
  |
[extractQuestion] -- Validate input (min 3 chars)
  |
[queryPlanner] -- Determine if multi-step query is needed
  |
[cypherGenerator] -- LLM generates Cypher query
  |
[cypherExecutor] -- Execute & validate query
  |  \
  |   [cypherCorrection] <-> [cypherExecutor] (up to 3 retries)
  |
  |-- (multi-step) --> [cypherGenerator] for next sub-question
  |-- (done) -------> [analyticalResponse] -- Format answer + follow-ups
  |
 END
```

**Key capabilities:**

- Multi-step query decomposition for complex questions
- Self-correcting Cypher generation (up to 3 automatic retries)
- Graph-based reasoning over products, customers, and orders
- Context-aware follow-up question suggestions

## Tech Stack

| Layer         | Technology                                       |
| ------------- | ------------------------------------------------ |
| Framework     | LangGraph + LangChain                            |
| Backend       | Fastify, Node.js, TypeScript                     |
| Database      | Neo4j 5 (graph database)                         |
| LLM Provider  | OpenRouter (default model: Claude Sonnet 4)      |
| Validation    | Zod                                              |
| Observability | LangSmith (optional)                             |
| Test Data     | Faker.js                                         |

## Data Model

```
(Customer) --[:PLACED]--> (Order) --[:CONTAINS]--> (Product)
```

- **Product**: id, name, category (Electronics, Clothing, Home, Sports, Books), price
- **Customer**: id, name, email
- **Order**: id, status (paid/refunded), paymentMethod (credit_card/pix/boleto), amount, date

The seed script generates 50 customers, 200 orders, and uses 30 predefined products across 5 categories.

## Prerequisites

- Node.js 22+
- Yarn 4+
- Docker & Docker Compose

## Setup

```bash
# Install dependencies
yarn install

# Setup environment
cp .env.example .env
# Edit .env with your OpenRouter API key

# Start Neo4j
yarn docker:infra:up

# Seed the database (wait for Neo4j to be ready at http://localhost:7474)
yarn seed
```

## Environment Variables

| Variable             | Description                    | Example                          |
| -------------------- | ------------------------------ | -------------------------------- |
| `NEO4J_URI`          | Neo4j bolt connection          | `bolt://localhost:7687`          |
| `NEO4J_USER`         | Database user                  | `neo4j`                          |
| `NEO4J_PASSWORD`     | Database password              | `password`                       |
| `OPENROUTER_API_KEY` | OpenRouter API key             | `sk-or-v1-...`                   |
| `OPENROUTER_BASE_URL`| OpenRouter endpoint            | `https://openrouter.ai/api/v1`  |
| `LLM_MODEL`          | LLM model identifier           | `anthropic/claude-sonnet-4`     |
| `LLM_TEMPERATURE`    | Model temperature (0-1)        | `0`                              |
| `LANGSMITH_API_KEY`  | LangSmith key (optional)       | `lsv2_pt_...`                    |
| `LANGCHAIN_TRACING`  | Enable tracing                 | `true`                           |
| `LANGSMITH_PROJECT`  | LangSmith project name         | `Product Recommendations`        |

## Running

```bash
# Development with hot reload
yarn dev

# Development with LangGraph Studio
yarn dev:langgraph

# Production
yarn start
```

The server listens on `http://0.0.0.0:4000`.

## API

### POST /recommendations

**Request:**

```json
{
  "question": "What are the top-selling products?"
}
```

**Response:**

```json
{
  "answer": "Based on the data, the top-selling products by number of orders are...",
  "followUpQuestions": [
    "What is the revenue breakdown for these top products?",
    "How have the top sellers' sales changed over time?"
  ],
  "query": "MATCH (o:Order)-[:CONTAINS]->(p:Product)...",
  "error": null
}
```

**Example questions:**

- "What are the top-selling products?"
- "Which products have the highest refund rate?"
- "What will customer c1 likely buy next based on their purchase history?"
- "What is the revenue distribution by product?"
- "Which products have high sales but also high refund rates?"

## Testing

```bash
# Run E2E tests
yarn test:e2e

# Run all tests
yarn test
```

## Infrastructure

```bash
# Stop Neo4j
yarn docker:infra:down

# Clean up volumes (deletes all data)
yarn docker:infra:cleanup

# View logs
yarn docker:infra:logs
```

## Project Structure

```
src/
  index.ts                           # Entry point
  server.ts                          # Fastify HTTP server
  config.ts                          # Environment configuration
  graph/
    graph.ts                         # State definitions
    factory.ts                       # LangGraph workflow construction
    nodes/
      extractQuestionNode.ts         # Input validation
      queryPlannerNode.ts            # Single vs multi-step analysis
      cypherGeneratorNode.ts         # Cypher query generation
      cypherExecutorNode.ts          # Query execution & validation
      cypherCorrectionNode.ts        # Self-correction on failure
      analyticalResponseNode.ts      # Response formatting
  services/
    neo4jService.ts                  # Neo4j driver & query execution
    llmService.ts                    # LLM interface via OpenRouter
  prompts/
    recommendationsContext.ts        # Graph schema & Cypher examples
    queryAnalyzer.ts                 # Multi-step detection prompt
    cypherGenerator.ts               # Query generation prompt
    cypherCorrection.ts              # Query correction prompt
    analyticalResponse.ts            # Response formatting prompt
data/
  products.json                      # 30 predefined products
  seed.ts                            # Database seeding script
  seedHelpers.ts                     # Faker-based data generation
tests/
  recommendations.e2e.test.ts        # E2E test suite
```
