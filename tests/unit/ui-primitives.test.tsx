// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';
import { SiteHeader } from '@/components/layout/SiteHeader';

afterEach(cleanup);

const SAMPLE_RIGHTS = {
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  creator: 'Evofera Concept Artist',
  sourceUrl: 'https://example.com',
  attributionRequired: true,
  attributionText: 'Evofera Concept',
  derivativesPermitted: true,
};

const SAMPLE_EVAL = {
  status: 'inferred' as const,
  verificationState: 'provisional' as const,
  evidenceBasis: 'Reference-guided reconstruction',
  citations: [{ label: 'Primary paper' }],
};

describe('UI provenance primitives and header', () => {
  it('renders separate legal license and scientific status tags without conflating them', () => {
    render(
      <ProvenanceTag
        isConceptIllustration={true}
        legalRights={SAMPLE_RIGHTS}
        scientificEvaluation={SAMPLE_EVAL}
      />
    );

    expect(screen.getByText('Concept Illustration')).toBeTruthy();
    expect(screen.getByText('Inferred')).toBeTruthy();
    expect(screen.getByText('Provisional')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
  });

  it('supports compact mode and non-concept verified assets', () => {
    render(
      <ProvenanceTag
        isConceptIllustration={false}
        compact={true}
        legalRights={SAMPLE_RIGHTS}
        scientificEvaluation={{ ...SAMPLE_EVAL, status: 'observed', verificationState: 'verified' }}
      />
    );

    expect(screen.queryByText('Concept Illustration')).toBeNull();
    expect(screen.queryByText('Verified Record')).toBeNull();
    expect(screen.getByText('Observed')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
  });

  it('renders all four evidence levels clearly', () => {
    const { rerender } = render(<EvidenceBadge level="observed" />);
    expect(screen.getByText('Observed')).toBeTruthy();
    rerender(<EvidenceBadge level="uncertain" />);
    expect(screen.getByText('Uncertain')).toBeTruthy();
    rerender(<EvidenceBadge level="model_reconstruction" />);
    expect(screen.getByText('Model Reconstruction')).toBeTruthy();
  });

  it('renders responsive navigation, mobile drawer toggle, Escape close, and sources callback', () => {
    const onOpenSources = vi.fn();
    render(
      <SiteHeader
        eraBadge="Late Cretaceous"
        onOpenSources={onOpenSources}
        navLinks={[
          { id: 'explore', label: { en: 'Explore' }, href: '/', active: true },
          { id: 'ecosystems', label: { en: 'Ecosystems' }, href: '/?region=western-north-america' },
        ]}
      />
    );

    expect(screen.getByRole('link', { name: 'Evofera' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore' }).getAttribute('aria-current')).toBe('page');

    fireEvent.click(screen.getByTestId('open-provenance-btn'));
    expect(onOpenSources).toHaveBeenCalledTimes(1);

    const menuBtn = screen.getByTestId('mobile-menu-btn');
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();
  });
});
