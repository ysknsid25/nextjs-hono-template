import { describe, expect, it } from 'vitest';
import * as creations from './creations';
import * as materials from './materials';
import * as recipes from './transmutations';
import { alchemist } from '.';

describe('錬金術師の口', () => {
  it('素材と物の名前は重ならず、すべてに理解と錬成がある', () => {
    const names = [...Object.keys(materials), ...Object.keys(creations)];
    expect(new Set(names).size).toBe(names.length);
    expect(Object.keys(alchemist.understand)).toHaveLength(names.length);
    expect(Object.keys(alchemist.transmute)).toHaveLength(names.length + Object.keys(recipes).length);
  });

  it('理解できないものは ok: false だけを返し、錬成は例外にする', () => {
    expect(alchemist.understand.pathSegment('abc')).toEqual({ ok: true, value: 'abc' });
    expect(alchemist.understand.pathSegment('a/b')).toEqual({ ok: false });
    expect(alchemist.transmute.pathSegment('abc')).toBe('abc');
    expect(() => alchemist.transmute.pathSegment('a/b')).toThrow();
  });

  it('物は分解しても元が残る', () => {
    const report = alchemist.transmute.cspViolationReport({ type: 'csp-violation', body: { effectiveDirective: 'script-src', documentURL: '/' } });
    expect(alchemist.decompose.cspViolationReport(report)).toEqual(report);
  });
});
