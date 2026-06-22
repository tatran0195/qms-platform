import { describe, it, expect } from 'vitest';
import { objectsToCsv } from '../export.js';

describe('objectsToCsv', () => {
  it('converts objects to CSV with headers', () => {
    const data = [
      { name: 'Alice', age: '30', role: 'admin' },
      { name: 'Bob', age: '25', role: 'user' },
    ];
    const csv = objectsToCsv(data);
    expect(csv).toContain('name,age,role');
    expect(csv).toContain('Alice,30,admin');
    expect(csv).toContain('Bob,25,user');
  });

  it('uses custom column labels', () => {
    const data = [{ name: 'Test', status: 'active' }];
    const csv = objectsToCsv(data, [
      { key: 'name', label: 'Document Name' },
      { key: 'status', label: 'Current Status' },
    ]);
    expect(csv).toContain('Document Name,Current Status');
    expect(csv).toContain('Test,active');
  });

  it('escapes values with commas', () => {
    const data = [{ description: 'Hello, World', id: '1' }];
    const csv = objectsToCsv(data);
    expect(csv).toContain('"Hello, World"');
  });

  it('escapes values with double quotes', () => {
    const data = [{ note: 'He said "hello"', id: '1' }];
    const csv = objectsToCsv(data);
    expect(csv).toContain('"He said ""hello"""');
  });

  it('escapes values with newlines', () => {
    const data = [{ text: 'Line1\nLine2', id: '1' }];
    const csv = objectsToCsv(data);
    expect(csv).toContain('"Line1\nLine2"');
  });

  it('returns empty string for empty data', () => {
    expect(objectsToCsv([])).toBe('');
  });

  it('handles null/undefined values', () => {
    const data = [{ name: 'Test', value: null as any }];
    const csv = objectsToCsv(data);
    expect(csv).toContain('Test,');
  });
});
