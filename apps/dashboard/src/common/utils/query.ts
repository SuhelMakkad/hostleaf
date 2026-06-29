import {
  defaultShouldDehydrateQuery,
  MutationCache,
  QueryClient,
  type Mutation,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import superjson from 'superjson';
import { getDisplayErrorMessage } from '@/utils/error-message';

const isSilentMutation = (mutation: Mutation<unknown, unknown, unknown, unknown>): boolean =>
  mutation.meta?.silent === true;

// Mutations toast on failure via sonner unless they opt out with
// meta: { silent: true }. Per-mutation onError still runs alongside this.
const handleMutationError = (
  error: unknown,
  _vars: unknown,
  _ctx: unknown,
  mutation: Mutation<unknown, unknown, unknown, unknown>
): void => {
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
