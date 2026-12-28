import { PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler } from "kysely";

export function pgliteDialect(client) {
  // PGlite has one connection. Reserve it for the full lifetime of a Kysely
  // transaction, not just for each individual statement.
  let released = Promise.resolve();
  return {
    createAdapter: () => new PostgresAdapter(),
    createIntrospector: (db) => new PostgresIntrospector(db),
    createQueryCompiler: () => new PostgresQueryCompiler(),
    createDriver: () => ({
      async init() {},
      async acquireConnection() {
        const previous = released;
        let release;
        released = new Promise((resolve) => { release = resolve; });
        await previous;
        return {
          release,
          async executeQuery({ sql, parameters }) {
            const result = await client.query(sql, [...parameters]);
            return {
              rows: result.rows,
              numAffectedRows: result.affectedRows === undefined ? undefined : BigInt(result.affectedRows),
            };
          },
          async *streamQuery() {
            throw new Error("PGlite no admite consultas en streaming.");
          },
        };
      },
      async beginTransaction(_connection, settings) {
        if (settings.isolationLevel || settings.accessMode) {
          throw new Error("Aislamiento de transacción personalizado no configurado para PGlite.");
        }
        await client.exec("BEGIN");
      },
      async commitTransaction() {
        await client.exec("COMMIT");
      },
      async rollbackTransaction() {
        await client.exec("ROLLBACK");
      },
      async releaseConnection(connection) {
        connection.release();
      },
      async destroy() {
        await released;
        await client.close();
      },
    }),
  };
}
