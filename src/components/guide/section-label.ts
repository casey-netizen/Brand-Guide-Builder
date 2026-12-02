import type { GuideSection } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';

/** A section's name for the contents list and PDF footers. Direction pages add their direction's name, so two don't read the same. */
export function sectionLabel(s: GuideSection, bundle: BrandBundle): string {
  if (s.type !== 'direction') return s.title;
  const heading = (bundle.blocksBySection.get(s.id) ?? []).find((b) => b.kind === 'heading');
  const name = heading?.kind === 'heading' ? heading.data.text.trim() : '';
  return name ? `${s.title}: ${name}` : s.title;
}
