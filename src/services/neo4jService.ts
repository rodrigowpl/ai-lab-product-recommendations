import neo4j, { type Driver, type Integer } from "neo4j-driver";
import { config } from "../config.ts";

export class Neo4jService {
  private driver: Driver | null = null;

  private getDriver(): Driver {
    if (!this.driver) {
      this.driver = neo4j.driver(
        config.neo4j.uri,
        neo4j.auth.basic(config.neo4j.user, config.neo4j.password),
      );
    }
    return this.driver;
  }

  async query(
    cypher: string,
    params?: Record<string, unknown>,
  ): Promise<Record<string, unknown>[]> {
    const result = await this.getDriver().executeQuery(cypher, params ?? {});
    return result.records.map((record) => {
      const obj: Record<string, unknown> = {};
      for (const key of record.keys as string[]) {
        const value = record.get(key);
        obj[key] = this.toPlainValue(value);
      }
      return obj;
    });
  }

  async validateQuery(cypher: string): Promise<boolean> {
    const session = this.getDriver().session();
    try {
      await session.run(`EXPLAIN ${cypher}`);
      return true;
    } catch (error) {
      return false;
    } finally {
      await session.close();
    }
  }

  async close(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.driver = null;
    }
  }

  private toPlainValue(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (neo4j.isInt(value)) return (value as Integer).toNumber();
    if (typeof value === "object" && value !== null) {
      if ("low" in value && "high" in value) {
        return neo4j.int(value as Integer).toNumber();
      }
      if (Array.isArray(value)) return value.map((v) => this.toPlainValue(v));
      const plain: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        plain[k] = this.toPlainValue(v);
      }
      return plain;
    }
    return value;
  }
}
