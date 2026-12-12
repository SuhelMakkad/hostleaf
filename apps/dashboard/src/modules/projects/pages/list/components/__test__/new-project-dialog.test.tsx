import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { SubdomainStatus } from '@/modules/projects/hooks/use-subdomain-status';
import { NewProjectDialog } from '../new-project-dialog';

// Drive the live subdomain status from the test: empty stays idle (a random URL
// is fine), anything non-empty resolves to whatever the current test set.
const status = vi.hoisted(() => ({ current: { state: 'available' } as SubdomainStatus }));

vi.mock('@/modules/projects/hooks/use-subdomain-status', () => ({
  useSubdomainStatus: (raw: string): SubdomainStatus =>
    raw.trim() === '' ? { state: 'idle' } : status.current,
}));

const { create, track } = vi.hoisted(() => ({ create: vi.fn(), track: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ track }));
vi.mock('@/modules/projects/components/emoji-picker-button', () => ({
  EmojiPickerButton: () => null,
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

// These tests cover the paid path where the user can choose a subdomain; stub
// the plan hook to grant it so the SubdomainField renders. (The Free path
// renders the upgrade notice instead, exercised separately.)
vi.mock('@/hooks/use-plan', () => ({
  usePlan: () => ({ plan: 'standard', limits: { canChooseSubdomain: true }, isPending: false }),
}));

vi.mock('@/components/providers/trpc', () => ({
  useTRPC: () => ({
    project: {
      create: { mutationOptions: (opts: object) => ({ ...opts, mutationFn: create }) },
      list: { queryFilter: () => ({ queryKey: ['project', 'list'] }) },
    },
  }),
}));

function renderDialog(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /new project/i }));
}

const subdomainInput = () => screen.getByLabelText('Subdomain') as HTMLInputElement;

beforeEach(() => {
  status.current = { state: 'available' };
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('NewProjectDialog subdomain seeding', () => {
  it('derives the subdomain from the name and keeps it read-only while valid', async () => {
    const user = userEvent.setup();
    renderDialog(<NewProjectDialog />);
    await openDialog(user);

    await user.type(screen.getByLabelText('Name'), 'Checkout Redesign');

    expect(subdomainInput().value).toBe('checkout-redesign');
    expect(subdomainInput().readOnly).toBe(true);
    // Auto mode shows the pencil, not the random generator.
    expect(screen.getByRole('button', { name: /edit the subdomain/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /generate a random subdomain/i })
    ).not.toBeInTheDocument();
  });

  it('reverts to an editable field (seeded with the slug) when the derived subdomain settles as taken', async () => {
    const user = userEvent.setup();
    renderDialog(<NewProjectDialog />);
    await openDialog(user);

    // Type the full name while availability is unknown/free — stays auto.
    await user.type(screen.getByLabelText('Name'), 'Checkout Redesign');
    expect(subdomainInput().readOnly).toBe(true);

    // The debounced availability check now comes back "taken"; a re-render
    // (a trailing space that leaves the slug unchanged) lets the effect react.
    status.current = { state: 'taken', message: 'That subdomain is already taken.' };
    await user.type(screen.getByLabelText('Name'), ' ');

    // Field unlocks, retains the derived value, and swaps the pencil for the generator.
    expect(subdomainInput().readOnly).toBe(false);
    expect(subdomainInput().value).toBe('checkout-redesign');
    expect(
      screen.getByRole('button', { name: /generate a random subdomain/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit the subdomain/i })).not.toBeInTheDocument();
  });

  it('does not freeze the subdomain when the name passes through a reserved word', async () => {
    // The slug is `app` (reserved → invalid) at the keystroke before the space,
    // then `app-redesign` once typing continues. Invalid must NOT lock the field.
    status.current = { state: 'invalid', message: 'That subdomain is reserved.' };
    const user = userEvent.setup();
    renderDialog(<NewProjectDialog />);
    await openDialog(user);

    await user.type(screen.getByLabelText('Name'), 'App Redesign');

    // Still tracking the name (auto, read-only) — it followed through to the full slug.
    expect(subdomainInput().readOnly).toBe(true);
    expect(subdomainInput().value).toBe('app-redesign');
  });

  it('lets the user take over the subdomain via the pencil and edit it freely', async () => {
    const user = userEvent.setup();
    renderDialog(<NewProjectDialog />);
    await openDialog(user);

    await user.type(screen.getByLabelText('Name'), 'Checkout Redesign');
    await user.click(screen.getByRole('button', { name: /edit the subdomain/i }));

    const input = subdomainInput();
    expect(input.readOnly).toBe(false);
    expect(input.value).toBe('checkout-redesign');

    await user.type(input, '-v2');
    expect(subdomainInput().value).toBe('checkout-redesign-v2');

    // Typing more of the name no longer changes the now-manual subdomain.
    await user.type(screen.getByLabelText('Name'), ' Final');
    expect(subdomainInput().value).toBe('checkout-redesign-v2');
  });

  it('leaves the subdomain blank for a name too short to slug (server picks a random URL)', async () => {
    const user = userEvent.setup();
    renderDialog(<NewProjectDialog />);
    await openDialog(user);

    await user.type(screen.getByLabelText('Name'), 'Hi');

    expect(subdomainInput().value).toBe('');
    expect(subdomainInput().readOnly).toBe(true);
  });
});

describe('Project creation analytics', () => {
  it.each(['success', 'failure'])(
    'tracks one attempt and one %s without the project details',
    async (outcome) => {
      if (outcome === 'success')
        create.mockResolvedValueOnce({ id: 'private-id', name: 'Private' });
      else create.mockRejectedValueOnce(new Error('Private details'));

      const user = userEvent.setup();
      renderDialog(<NewProjectDialog />);
      await openDialog(user);
      expect(track.mock.calls).toEqual([['project_create_opened']]);
      await user.type(screen.getByLabelText('Name'), 'Private');
      await user.click(screen.getByRole('button', { name: 'Create project' }));
      await waitFor(() =>
        expect(track.mock.calls).toEqual([
          ['project_create_opened'],
          ['project_create_started'],
          outcome === 'success'
            ? ['project_created', { subdomain_type: 'custom' }]
            : ['project_create_failed'],
        ])
      );
    }
  );
});
