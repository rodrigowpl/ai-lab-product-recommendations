import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../src/server.ts";
import { Neo4jService } from "../src/services/neo4jService.ts";
import { readFileSync } from "node:fs";
import { generateCustomers, generateOrders } from "../data/seedHelpers.ts";
import type { FastifyInstance } from "fastify";

describe("Product Recommendations E2E", () => {
  let app: FastifyInstance;
  const neo4j = new Neo4jService();

  before(async () => {
    // Seed database
    await neo4j.query("MATCH (n) DETACH DELETE n");

    const products = JSON.parse(
      readFileSync(new URL("../data/products.json", import.meta.url), "utf-8"),
    );
    await neo4j.query(
      `UNWIND $products AS p
       MERGE (prod:Product {id: p.id})
       SET prod.name = p.name, prod.category = p.category, prod.price = p.price`,
      { products },
    );

    const customers = generateCustomers(50);
    await neo4j.query(
      `UNWIND $customers AS c
       MERGE (cust:Customer {id: c.id})
       SET cust.name = c.name, cust.email = c.email`,
      { customers },
    );

    const customerIds = customers.map((c) => c.id);
    const productIds = products.map((p: { id: string }) => p.id);
    const orders = generateOrders(200, customerIds, productIds);

    await neo4j.query(
      `UNWIND $orders AS o
       MERGE (ord:Order {id: o.id})
       SET ord.status = o.status, ord.paymentMethod = o.paymentMethod,
           ord.amount = o.amount, ord.date = o.date`,
      { orders },
    );

    await neo4j.query(
      `UNWIND $orders AS o
       MATCH (c:Customer {id: o.customerId})
       MATCH (ord:Order {id: o.id})
       MERGE (c)-[:PLACED {date: ord.date}]->(ord)`,
      { orders },
    );

    const containsData = orders.flatMap((o) =>
      o.productIds.map((pid) => ({
        orderId: o.id,
        productId: pid,
        quantity: 1,
      })),
    );
    await neo4j.query(
      `UNWIND $items AS item
       MATCH (ord:Order {id: item.orderId})
       MATCH (p:Product {id: item.productId})
       MERGE (ord)-[:CONTAINS {quantity: item.quantity}]->(p)`,
      { items: containsData },
    );

    // Create Fastify app
    app = createServer();
    await app.ready();
  });

  after(async () => {
    await app.close();
    await neo4j.close();
  });

  async function askQuestion(question: string) {
    const response = await app.inject({
      method: "POST",
      url: "/recommendations",
      payload: { question },
    });
    return {
      statusCode: response.statusCode,
      body: JSON.parse(response.body),
    };
  }

  // REC-01: Top-selling products
  it("should return top-selling products", async () => {
    const { statusCode, body } = await askQuestion(
      "What are the top-selling products?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
    assert.ok(body.answer.length > 0, "Answer should not be empty");
    assert.ok(!body.error, "Should not have an error");
  });

  // REC-02: Refund rate analysis
  it("should return refund rate analysis", async () => {
    const { statusCode, body } = await askQuestion(
      "Which products have the highest refund rate?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
    assert.ok(!body.error, "Should not have an error");
  });

  // REC-03: Personalized purchase predictions
  it("should return purchase predictions for a customer", async () => {
    const { statusCode, body } = await askQuestion(
      "What will customer c1 likely buy next based on their purchase history?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
    assert.ok(!body.error, "Should not have an error");
  });

  // REC-04: Revenue distribution
  it("should return revenue distribution by product", async () => {
    const { statusCode, body } = await askQuestion(
      "What is the revenue distribution by product?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
    assert.ok(!body.error, "Should not have an error");
  });

  // REC-05: Multi-step complex query
  it("should handle multi-step complex queries", async () => {
    const { statusCode, body } = await askQuestion(
      "Which products have high sales but also high refund rates?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
    assert.ok(!body.error, "Should not have an error");
  });

  // REC-06: Follow-up questions
  it("should include follow-up questions in responses", async () => {
    const { statusCode, body } = await askQuestion(
      "What are the top-selling products in Electronics?",
    );
    assert.equal(statusCode, 200);
    assert.ok(
      Array.isArray(body.followUpQuestions),
      "Should have followUpQuestions array",
    );
    assert.ok(
      body.followUpQuestions.length >= 2,
      "Should have at least 2 follow-up questions",
    );
    assert.ok(
      body.followUpQuestions.length <= 4,
      "Should have at most 4 follow-up questions",
    );
  });

  // Edge: empty question
  it("should return 400 for empty question", async () => {
    const { statusCode } = await askQuestion("ab");
    assert.equal(statusCode, 400);
  });

  // Edge: out-of-domain question
  it("should handle out-of-domain questions gracefully", async () => {
    const { statusCode, body } = await askQuestion(
      "What is the weather forecast for tomorrow?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
  });

  // Edge: query returns no results
  it("should handle no-results scenarios gracefully", async () => {
    const { statusCode, body } = await askQuestion(
      "What are the sales for a product called SuperMegaUltraWidget9999?",
    );
    assert.equal(statusCode, 200);
    assert.ok(body.answer, "Should have an answer");
  });
});
