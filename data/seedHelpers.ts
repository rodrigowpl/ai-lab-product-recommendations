import { faker } from "@faker-js/faker";

export interface Customer {
  id: string;
  name: string;
  email: string;
}

export interface Order {
  id: string;
  customerId: string;
  status: "paid" | "refunded";
  paymentMethod: "credit_card" | "pix" | "boleto";
  amount: number;
  date: string;
  productIds: string[];
}

export function generateCustomers(count: number): Customer[] {
  faker.seed(42);
  const customers: Customer[] = [];
  for (let i = 0; i < count; i++) {
    customers.push({
      id: `c${i + 1}`,
      name: faker.person.fullName(),
      email: faker.internet.email(),
    });
  }
  return customers;
}

export function generateOrders(
  count: number,
  customerIds: string[],
  productIds: string[],
): Order[] {
  faker.seed(123);
  const paymentMethods: ("credit_card" | "pix" | "boleto")[] = [
    "credit_card",
    "pix",
    "boleto",
  ];
  const orders: Order[] = [];

  for (let i = 0; i < count; i++) {
    const numProducts = faker.number.int({ min: 1, max: 3 });
    const selectedProducts = faker.helpers
      .shuffle(productIds)
      .slice(0, numProducts);
    const status: "paid" | "refunded" =
      faker.number.float({ min: 0, max: 1 }) < 0.8 ? "paid" : "refunded";

    orders.push({
      id: `o${i + 1}`,
      customerId: faker.helpers.arrayElement(customerIds),
      status,
      paymentMethod: faker.helpers.arrayElement(paymentMethods),
      amount: parseFloat(
        faker.number.float({ min: 14.99, max: 500.0 }).toFixed(2),
      ),
      date: faker.date
        .between({ from: "2024-01-01", to: "2025-12-31" })
        .toISOString()
        .split("T")[0],
      productIds: selectedProducts,
    });
  }

  return orders;
}
