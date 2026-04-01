import { readFileSync } from "node:fs";
import { Neo4jService } from "../src/services/neo4jService.ts";
import { generateCustomers, generateOrders } from "./seedHelpers.ts";

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
}

async function seed() {
  const neo4j = new Neo4jService();

  console.log("Clearing database...");
  await neo4j.query("MATCH (n) DETACH DELETE n");

  const products: Product[] = JSON.parse(
    readFileSync(new URL("./products.json", import.meta.url), "utf-8"),
  );

  console.log(`Seeding ${products.length} products...`);
  await neo4j.query(
    `UNWIND $products AS p
     MERGE (prod:Product {id: p.id})
     SET prod.name = p.name, prod.category = p.category, prod.price = p.price`,
    { products },
  );

  const customers = generateCustomers(50);
  console.log(`Seeding ${customers.length} customers...`);
  await neo4j.query(
    `UNWIND $customers AS c
     MERGE (cust:Customer {id: c.id})
     SET cust.name = c.name, cust.email = c.email`,
    { customers },
  );

  const customerIds = customers.map((c) => c.id);
  const productIds = products.map((p) => p.id);
  const orders = generateOrders(200, customerIds, productIds);

  console.log(`Seeding ${orders.length} orders...`);
  await neo4j.query(
    `UNWIND $orders AS o
     MERGE (ord:Order {id: o.id})
     SET ord.status = o.status, ord.paymentMethod = o.paymentMethod,
         ord.amount = o.amount, ord.date = o.date`,
    { orders },
  );

  console.log("Creating PLACED relationships...");
  await neo4j.query(
    `UNWIND $orders AS o
     MATCH (c:Customer {id: o.customerId})
     MATCH (ord:Order {id: o.id})
     MERGE (c)-[:PLACED {date: ord.date}]->(ord)`,
    { orders },
  );

  console.log("Creating CONTAINS relationships...");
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

  const productCount = await neo4j.query(
    "MATCH (p:Product) RETURN count(p) AS count",
  );
  const customerCount = await neo4j.query(
    "MATCH (c:Customer) RETURN count(c) AS count",
  );
  const orderCount = await neo4j.query(
    "MATCH (o:Order) RETURN count(o) AS count",
  );

  console.log("Seed complete:", {
    products: productCount[0].count,
    customers: customerCount[0].count,
    orders: orderCount[0].count,
  });

  await neo4j.close();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
