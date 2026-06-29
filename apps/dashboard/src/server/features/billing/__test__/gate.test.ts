import { describe, expect, it } from 'vitest';
import { PLAN_LIMITS } from '@/lib/plan-limits';
import {
  assertCanChooseSubdomain,
  assertCanRenameSubdomain,
  assertFileSizeAllowed,
  assertProjectCount,
  assertStorageHeadroom,
  assertVisibilityAllowed,
  FeatureGateError,
} from '../gate';

const MB = 1024 * 1024;

describe('billing gate', () => {
  describe('assertProjectCount', () => {
    it('blocks a new project at the Free cap (3)', () => {
      expect(() => assertProjectCount(3, PLAN_LIMITS.free)).toThrow(FeatureGateError);
    });

    it('allows creating up to the cap', () => {
      expect(() => assertProjectCount(2, PLAN_LIMITS.free)).not.toThrow();
    });

    it('never blocks on the Pro (unlimited) plan', () => {
      expect(() => assertProjectCount(10_000, PLAN_LIMITS.pro)).not.toThrow();
    });
  });

  describe('assertFileSizeAllowed', () => {
    it('rejects a file larger than the Free per-file limit (5 MB)', () => {
      expect(() => assertFileSizeAllowed(6 * MB, PLAN_LIMITS.free)).toThrow(FeatureGateError);
    });

    it('accepts a file within the limit', () => {
      expect(() => assertFileSizeAllowed(4 * MB, PLAN_LIMITS.free)).not.toThrow();
    });

    it('accepts a 50 MB file on Pro', () => {
      expect(() => assertFileSizeAllowed(50 * MB, PLAN_LIMITS.pro)).not.toThrow();
    });
  });

  describe('assertStorageHeadroom', () => {
    it('blocks an upload that would exceed the Free quota (100 MB)', () => {
      expect(() => assertStorageHeadroom(99 * MB, 2 * MB, PLAN_LIMITS.free)).toThrow(
        FeatureGateError
      );
    });

    it('allows an upload that fits', () => {
      expect(() => assertStorageHeadroom(50 * MB, 10 * MB, PLAN_LIMITS.free)).not.toThrow();
    });
  });

  describe('assertVisibilityAllowed', () => {
    it('blocks private/shared on Free', () => {
      expect(() => assertVisibilityAllowed('private', PLAN_LIMITS.free)).toThrow(FeatureGateError);
      expect(() => assertVisibilityAllowed('shared', PLAN_LIMITS.free)).toThrow(FeatureGateError);
    });

    it('always allows public', () => {
      expect(() => assertVisibilityAllowed('public', PLAN_LIMITS.free)).not.toThrow();
    });

    it('allows private on Standard but still blocks shared (Pro-only)', () => {
      expect(() => assertVisibilityAllowed('private', PLAN_LIMITS.standard)).not.toThrow();
      expect(() => assertVisibilityAllowed('shared', PLAN_LIMITS.standard)).toThrow(
        FeatureGateError
      );
    });

    it('allows both private and shared on Pro', () => {
      expect(() => assertVisibilityAllowed('private', PLAN_LIMITS.pro)).not.toThrow();
      expect(() => assertVisibilityAllowed('shared', PLAN_LIMITS.pro)).not.toThrow();
    });

    it('points shared upgrades at Pro', () => {
      try {
        assertVisibilityAllowed('shared', PLAN_LIMITS.standard);
        expect.unreachable('should have thrown');
      } catch (err) {
        expect((err as FeatureGateError).featureGate.minimumPlan).toBe('pro');
      }
    });
  });

  describe('assertCanChooseSubdomain', () => {
    it('blocks on Free', () => {
      expect(() => assertCanChooseSubdomain(PLAN_LIMITS.free)).toThrow(FeatureGateError);
    });

    it('allows on paid plans', () => {
      expect(() => assertCanChooseSubdomain(PLAN_LIMITS.standard)).not.toThrow();
      expect(() => assertCanChooseSubdomain(PLAN_LIMITS.pro)).not.toThrow();
    });
  });

  describe('assertCanRenameSubdomain', () => {
    it('blocks on Free and Standard (Pro-only)', () => {
      expect(() => assertCanRenameSubdomain(PLAN_LIMITS.free)).toThrow(FeatureGateError);
      expect(() => assertCanRenameSubdomain(PLAN_LIMITS.standard)).toThrow(FeatureGateError);
    });

    it('allows on Pro', () => {
      expect(() => assertCanRenameSubdomain(PLAN_LIMITS.pro)).not.toThrow();
    });

    it('points rename upgrades at Pro', () => {
      try {
        assertCanRenameSubdomain(PLAN_LIMITS.standard);
        expect.unreachable('should have thrown');
      } catch (err) {
        expect((err as FeatureGateError).featureGate.minimumPlan).toBe('pro');
      }
    });
  });

  it('carries a FEATURE_GATE cause the client can read', () => {
    try {
      assertProjectCount(3, PLAN_LIMITS.free);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(FeatureGateError);
      const gate = err as FeatureGateError;
      expect(gate.featureGate.kind).toBe('FEATURE_GATE');
      expect(gate.featureGate.feature).toBe('projects');
      expect(gate.featureGate.minimumPlan).toBe('standard');
    }
  });
});
