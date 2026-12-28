import MakerStoryBlock from '@/features/editorial/components/maker-story-block';
import Container from '@/components/layout/container';
import RodRule from '@/features/editorial/components/rod-rule';
import Panel from '@/components/layout/panel';
import { loadMakerStories } from '@/features/editorial/services/home-data';

/**
 * The one block on Home with no derivable source — authored prose, written per shop and edited in
 * the Supabase dashboard. Absent until somebody writes one.
 *
 * An editorial spread in a contained panel: the panel lives in here rather than in the page, so
 * an absent story leaves no empty block behind it. It is a maker in their own words, not a
 * testimonial, and the heading ("Maker story — From the bench") says so.
 */
export default async function MakerStorySection() {
  const [story] = await loadMakerStories();
  if (!story) return null;

  return (
    <Container as="section" aria-labelledby="home-maker-story">
      <RodRule />
      <Panel tone="raised" inset="flush">
        <MakerStoryBlock
          headingId="home-maker-story"
          eyebrow="Maker Story"
          title="From the Bench"
          quote={story.quote}
          author={story.author}
          shopName={story.shopName}
          image={story.imageUrl}
          imageCaption={story.imageCaption ?? undefined}
          narrative={story.narrative}
          ctaLabel="Visit the Shop"
          ctaHref={`/shop/${story.shopSlug}`}
        />
      </Panel>
    </Container>
  );
}
