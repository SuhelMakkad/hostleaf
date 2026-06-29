import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SubdomainStatus } from '@/modules/projects/hooks/use-subdomain-status';
import { SubdomainField } from '../subdomain-field';

const idle: SubdomainStatus = { state: 'idle' };

describe('SubdomainField', () => {
  it('renders the host suffix alongside the input', () => {
    render(<SubdomainField value="my-checkout" onChange={vi.fn()} status={idle} />);
    // NEXT_PUBLIC_SITE_HOST is set to localhost:8080 in vitest.config.ts.
    expect(screen.getByText('.localhost:8080')).toBeInTheDocument();
  });

  describe('editable mode (default)', () => {
    it('lets the user type into the input', async () => {
      const onChange = vi.fn();
      render(<SubdomainField value="" onChange={onChange} status={idle} />);

      await userEvent.type(screen.getByLabelText('Subdomain'), 'a');

      expect(onChange).toHaveBeenCalledWith('a');
    });

    it('shows the generate button when allowGenerate and fills a random value', async () => {
      const onChange = vi.fn();
      render(<SubdomainField value="" onChange={onChange} status={idle} allowGenerate />);

      const generate = screen.getByRole('button', { name: /generate a random subdomain/i });
      await userEvent.click(generate);

      expect(onChange).toHaveBeenCalledTimes(1);
      // generateProjectId() yields a non-empty subdomain-safe label.
      expect(onChange.mock.calls[0][0]).toMatch(/^[a-z0-9]+$/);
    });

    it('does not show the edit (pencil) button', () => {
      render(<SubdomainField value="x" onChange={vi.fn()} status={idle} allowGenerate />);
      expect(screen.queryByRole('button', { name: /edit the subdomain/i })).not.toBeInTheDocument();
    });
  });

  describe('auto mode (editable=false)', () => {
    it('renders the input read-only and shows the pencil instead of generate', () => {
      render(
        <SubdomainField
          value="checkout-redesign"
          onChange={vi.fn()}
          status={idle}
          allowGenerate
          editable={false}
          onRequestEdit={vi.fn()}
        />
      );

      expect((screen.getByLabelText('Subdomain') as HTMLInputElement).readOnly).toBe(true);
      expect(screen.getByRole('button', { name: /edit the subdomain/i })).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /generate a random subdomain/i })
      ).not.toBeInTheDocument();
      expect(screen.getByText(/set from the project name/i)).toBeInTheDocument();
    });

    it('calls onRequestEdit when the pencil is clicked', async () => {
      const onRequestEdit = vi.fn();
      render(
        <SubdomainField
          value="checkout-redesign"
          onChange={vi.fn()}
          status={idle}
          editable={false}
          onRequestEdit={onRequestEdit}
        />
      );

      await userEvent.click(screen.getByRole('button', { name: /edit the subdomain/i }));

      expect(onRequestEdit).toHaveBeenCalledTimes(1);
    });

    it('calls onRequestEdit when the read-only input itself is clicked', async () => {
      const onRequestEdit = vi.fn();
      render(
        <SubdomainField
          value="checkout-redesign"
          onChange={vi.fn()}
          status={idle}
          editable={false}
          onRequestEdit={onRequestEdit}
        />
      );

      await userEvent.click(screen.getByLabelText('Subdomain'));

      expect(onRequestEdit).toHaveBeenCalled();
    });
  });

  describe('status feedback', () => {
    it('surfaces a taken message and marks the field invalid', () => {
      const status: SubdomainStatus = {
        state: 'taken',
        message: 'That subdomain is already taken.',
      };
      render(<SubdomainField value="my-checkout" onChange={vi.fn()} status={status} />);

      expect(screen.getByText('That subdomain is already taken.')).toBeInTheDocument();
      expect(screen.getByLabelText('Subdomain')).toHaveAttribute('aria-invalid', 'true');
    });

    it('shows "Available" for a valid, free, non-empty value', () => {
      const status: SubdomainStatus = { state: 'available' };
      render(<SubdomainField value="my-checkout" onChange={vi.fn()} status={status} />);

      expect(screen.getByText('Available')).toBeInTheDocument();
    });
  });
});
