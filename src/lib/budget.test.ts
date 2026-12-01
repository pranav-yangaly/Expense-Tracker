import { describe, expect, it } from 'vitest';
import { budgetLevel, budgetPercent, crossedThreshold } from './budget';

describe('budget thresholds', () => {
  it('computes percent safely', () => {
    expect(budgetPercent(50, 200)).toBe(25);
    expect(budgetPercent(50, 0)).toBe(0);
  });

  it.each([
    [0, 'ok'],
    [79.99, 'ok'],
    [80, 'warn'],
    [99.9, 'warn'],
    [100, 'over'],
    [150, 'over'],
  ])('%s of 100 → %s', (spent, level) => {
    expect(budgetLevel(spent as number, 100)).toBe(level);
  });

  it('detects crossing 80%', () => {
    expect(crossedThreshold(70, 85, 100)).toBe(80);
  });
  it('detects crossing 100% (even jumping past 80%)', () => {
    expect(crossedThreshold(50, 120, 100)).toBe(100);
    expect(crossedThreshold(90, 100, 100)).toBe(100);
  });
  it('returns null when no threshold is newly crossed', () => {
    expect(crossedThreshold(10, 20, 100)).toBeNull();
    expect(crossedThreshold(85, 90, 100)).toBeNull();
    expect(crossedThreshold(110, 130, 100)).toBeNull();
    expect(crossedThreshold(10, 200, 0)).toBeNull();
  });
});
