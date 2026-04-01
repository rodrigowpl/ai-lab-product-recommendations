export const GRAPH_SCHEMA = `
## Neo4j Graph Schema

### Nodes
- Product { id: string, name: string, category: string, price: number }
  Categories: Electronics, Clothing, Home, Sports, Books
- Customer { id: string, name: string, email: string }
- Order { id: string, status: string, paymentMethod: string, amount: number, date: string }
  Status values: "paid", "refunded"
  Payment methods: "credit_card", "pix", "boleto"

### Relationships
- (Customer)-[:PLACED { date: string }]->(Order)
- (Order)-[:CONTAINS { quantity: number }]->(Product)

### Business Rules
- Revenue calculations: only include orders with status = "paid"
- Refund rate = (refunded orders for a product / total orders for a product) * 100
- Co-purchase patterns: customers who bought product A also bought product B
  Traversal: (c:Customer)-[:PLACED]->(o1:Order)-[:CONTAINS]->(p1:Product), same customer other orders
- Purchase predictions: find customers with similar purchase history, recommend products they bought that the target customer hasn't
`;

export const CYPHER_EXAMPLES = `
## Example Cypher Patterns

### Top-selling products (by number of orders containing them)
MATCH (o:Order)-[:CONTAINS]->(p:Product)
WHERE o.status = 'paid'
RETURN p.name AS product, p.category AS category, count(o) AS salesCount
ORDER BY salesCount DESC
LIMIT 10

### Product refund rates
MATCH (o:Order)-[:CONTAINS]->(p:Product)
WITH p, count(o) AS totalOrders,
     sum(CASE WHEN o.status = 'refunded' THEN 1 ELSE 0 END) AS refundedOrders
RETURN p.name AS product, totalOrders, refundedOrders,
       round(toFloat(refundedOrders) / totalOrders * 100, 2) AS refundRate
ORDER BY refundRate DESC

### Revenue by product (paid orders only)
MATCH (o:Order)-[:CONTAINS]->(p:Product)
WHERE o.status = 'paid'
RETURN p.name AS product, round(sum(o.amount), 2) AS revenue
ORDER BY revenue DESC

### Co-purchase patterns
MATCH (o1:Order)-[:CONTAINS]->(p1:Product),
      (o1)-[:CONTAINS]->(p2:Product)
WHERE p1.id < p2.id AND o1.status = 'paid'
RETURN p1.name AS product1, p2.name AS product2, count(o1) AS coOccurrences
ORDER BY coOccurrences DESC
LIMIT 10

### Purchase predictions for a customer
MATCH (target:Customer)-[:PLACED]->(to:Order)-[:CONTAINS]->(tp:Product)
WHERE target.name CONTAINS 'John'
WITH target, collect(DISTINCT tp.id) AS targetProducts
MATCH (similar:Customer)-[:PLACED]->(so:Order)-[:CONTAINS]->(sp:Product)
WHERE similar <> target AND sp.id IN targetProducts
WITH target, targetProducts, similar, count(DISTINCT sp) AS overlap
ORDER BY overlap DESC
LIMIT 5
MATCH (similar)-[:PLACED]->(ro:Order)-[:CONTAINS]->(rp:Product)
WHERE NOT rp.id IN targetProducts AND ro.status = 'paid'
RETURN DISTINCT rp.name AS recommendedProduct, rp.category AS category, count(*) AS score
ORDER BY score DESC
LIMIT 5
`;
