import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PricingSection } from '../pricing-section';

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
});
