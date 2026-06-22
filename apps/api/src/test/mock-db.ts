// Mock Kysely database factory for service unit tests
// Creates a chainable mock that supports Kysely's fluent query builder API
import { vi } from 'vitest';

/**
 * Create a mock query builder that supports Kysely's chaining pattern.
 * All builder methods return `this` for chaining; terminal methods return configurable results.
 */
export function createMockChain(terminalResults: { execute?: any; executeTakeFirst?: any }) {
  const chain: Record<string, any> = {};

  // Builder methods that return `this` for chaining
  const builderMethods = [
    'where', 'selectAll', 'select', 'values', 'set', 'returningAll',
    'orderBy', 'limit', 'offset', 'onConflict', 'doUpdateSet',
    'innerJoin', 'leftJoin', 'groupBy', 'having',
    'on', 'ref', 'as',
  ];

  for (const method of builderMethods) {
    chain[method] = vi.fn().mockReturnValue(chain);
  }

  // Terminal methods
  chain.execute = vi.fn().mockResolvedValue(terminalResults.execute ?? []);
  chain.executeTakeFirst = vi.fn().mockResolvedValue(
    terminalResults.executeTakeFirst ?? (Array.isArray(terminalResults.execute) ? terminalResults.execute[0] : terminalResults.execute),
  );

  return chain;
}

/**
 * Create a mock Kysely database instance.
 * Each query method (selectFrom, insertInto, etc.) returns a configurable mock chain.
 */
export function createMockDb(config?: {
  selectResult?: any;
  insertResult?: any;
  updateResult?: any;
  deleteResult?: any;
  transactionResult?: any;
}) {
  const selectChain = createMockChain({
    execute: config?.selectResult ?? [],
    executeTakeFirst: Array.isArray(config?.selectResult) ? config.selectResult[0] : config?.selectResult,
  });

  const insertChain = createMockChain({
    execute: config?.insertResult ?? [],
    executeTakeFirst: Array.isArray(config?.insertResult) ? config.insertResult[0] : config?.insertResult,
  });

  const updateChain = createMockChain({
    execute: config?.updateResult ?? [],
    executeTakeFirst: Array.isArray(config?.updateResult) ? config.updateResult[0] : config?.updateResult,
  });

  const deleteChain = createMockChain({
    execute: config?.deleteResult ?? [],
    executeTakeFirst: Array.isArray(config?.deleteResult) ? config.deleteResult[0] : config?.deleteResult,
  });

  // Count chain — for select((eb) => eb.fn.countAll()) subqueries
  // Returns a chain that supports where() etc and has its own execute
  const countChain = createMockChain({
    execute: [{ total: 0 }],
    executeTakeFirst: { total: 0 },
  });
  // Make countChain's where() return itself so .where().execute() works
  countChain.where = vi.fn().mockReturnValue(countChain);

  // Transaction mock — executes the callback with a mock trx that has the same chains
  const mockTransaction = vi.fn().mockReturnValue({
    execute: vi.fn().mockImplementation(async (callback: Function) => {
      const trx = {
        selectFrom: vi.fn().mockReturnValue(selectChain),
        insertInto: vi.fn().mockReturnValue(insertChain),
        updateTable: vi.fn().mockReturnValue(updateChain),
        deleteFrom: vi.fn().mockReturnValue(deleteChain),
        transaction: mockTransaction,
      };
      return callback(trx);
    }),
  });

  // Mutable state for count results — shared via closure
  let countResult: any = [{ total: 0 }];

  const db = {
    selectFrom: vi.fn().mockImplementation(() => {
      // Return a fresh chain each time selectFrom is called
      const chain: Record<string, any> = {};
      const builderMethods = [
        'where', 'selectAll', 'orderBy', 'limit', 'offset',
        'onConflict', 'doUpdateSet', 'returningAll',
        'innerJoin', 'leftJoin', 'ref', 'as',
      ];
      for (const method of builderMethods) {
        chain[method] = vi.fn().mockReturnValue(chain);
      }
      chain.select = vi.fn().mockImplementation((arg: any) => {
        if (typeof arg === 'function') {
          // Count query — return a chain that reads from the shared countResult
          const countSubChain: Record<string, any> = {};
          countSubChain.where = vi.fn().mockReturnValue(countSubChain);
          countSubChain.execute = vi.fn().mockImplementation(() => Promise.resolve(countResult));
          countSubChain.executeTakeFirst = vi.fn().mockImplementation(() => Promise.resolve(countResult?.[0] || countResult));
          return countSubChain;
        }
        return chain;
      });
      chain.execute = vi.fn().mockImplementation(() => Promise.resolve(selectChain.execute()));
      chain.executeTakeFirst = vi.fn().mockImplementation(() => Promise.resolve(selectChain.executeTakeFirst()));

      return chain;
    }),
    insertInto: vi.fn().mockReturnValue(insertChain),
    updateTable: vi.fn().mockReturnValue(updateChain),
    deleteFrom: vi.fn().mockReturnValue(deleteChain),
    transaction: mockTransaction,

    // Expose chains for assertions and mock configuration
    _selectChain: selectChain,
    _countChain: countChain,
    _insertChain: insertChain,
    _updateChain: updateChain,
    _deleteChain: deleteChain,

    // Helper to set count results for list tests
    _setCountResult: (result: any) => { countResult = result; },
  };

  return db;
}


