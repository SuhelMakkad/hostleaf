import {
  defaultShouldDehydrateQuery,
  MutationCache,
  QueryClient,
  type Mutation,
} from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { toast } from 'sonner';
import superjson from 'superjson';
import { track } from '@/lib/analytics';
import { featureGateCauseOf } from '@/lib/feature-gate';
import { openUpgradeDialog } from '@/stores/upgrade-dialog';
import { getDisplayErrorMessage } from '@/utils/error-message';

const isSilentMutation = (mutation: Mutation<unknown, unknown, unknown, unknown>): boolean =>
  mutation.meta?.silent === true;

// A billing gate failure carries its cause on the error data (attached by the
// tRPC errorFormatter). Returns the cause when this is a gate error, else null.
const gateCauseOf = (error: unknown) =>
  error instanceof TRPCClientError
    ? featureGateCauseOf((error.data as { featureGate?: unknown } | null)?.featureGate)
    : null;

// Mutations toast on failure via sonner unless they opt out with
// meta: { silent: true }. A billing gate error instead opens the global upgrade
// dialog (no toast) so the user gets a clear path to upgrade. Per-mutation
// onError still runs alongside this.
const handleMutationError = (
  error: unknown,
  _vars: unknown,
  _ctx: unknown,
  mutation: Mutation<unknown, unknown, unknown, unknown>
): void => {
  const gate = gateCauseOf(error);
  if (gate) {
    track('upgrade_prompt_viewed', { feature: gate.feature, minimum_plan: gate.minimumPlan });
    openUpgradeDialog({
      cause: gate,
      message: getDisplayErrorMessage(error, 'Upgrade to unlock this.'),
    });
    return;
  }
  if (isSilentMutation(mutation)) return;
  toast.error(getDisplayErrorMessage(error, 'Something went wrong. Please try again.'));
};

export const makeQueryClient = () => {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 30 * 1000,
      },
      dehydrate: {
        serializeData: superjson.serialize,
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
      hydrate: {
        deserializeData: superjson.deserialize,
      },
    },
    mutationCache: new MutationCache({ onError: handleMutationError }),
  });
};
