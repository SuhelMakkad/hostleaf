import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PricingSection } from '../pricing-section';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics', () => ({ track }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  track.mockClear();
});

describe('PricingSection', () => {
  it('renders all three plan tiers with labels', () => {
    render(<PricingSection />);
    // Plan names render as level-3 headings ("Free" also appears as the price,
    // so query the heading specifically).
    expect(screen.getByRole('heading', { level: 3, name: 'Free' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Standard' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Pro' })).toBeInTheDocument();
  });

  it('shows the standard monthly price from the pricing source of truth', () => {
    render(<PricingSection />);
    // PLAN_PRICING.standard.monthly === 6
    expect(screen.getByText(/\$6/)).toBeInTheDocument();
  });

  it('counts an impression only once when pricing is visible in the active tab', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    let intersect: (visible: boolean) => void;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          intersect = (visible) => callback([{ isIntersecting: visible }]);
        }
        observe() {}
        disconnect = disconnect;
      }
    );
    render(<PricingSection />);
    intersect!(true);
    expect(track).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    intersect!(true); // A queued observer callback may still run after disconnect.
    expect(track.mock.calls).toEqual([['pricing_viewed']]);
    expect(disconnect).toHaveBeenCalled();
  });

  it('identifies the plan chosen before signup without changing the signup link', () => {
    render(<PricingSection />);
    const link = screen.getByRole('link', { name: 'Choose Standard' });
    expect(link).toHaveAttribute('href', '/signup');
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);
    expect(track.mock.calls).toEqual([
      [
        'marketing_cta_clicked',
        {
          destination: 'signup',
          placement: 'pricing',
          plan: 'standard',
        },
      ],
    ]);
  });
});
