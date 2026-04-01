# State

## Decisions

- [2026-03-31] Graph DB chosen: Neo4j — graph relationships naturally model product-customer-order connections and enable pattern-based recommendations
- [2026-03-31] E2E tests only, no mocks — tests run against real seeded Neo4j to catch query/schema issues early
- [2026-03-31] LangGraph for workflow — enables self-correcting Cypher and multi-step query decomposition

## Blockers

_None_

## Lessons Learned

_None yet_

## Deferred Ideas

- Collaborative filtering ML models
- Real-time order event streaming
- Frontend dashboard
