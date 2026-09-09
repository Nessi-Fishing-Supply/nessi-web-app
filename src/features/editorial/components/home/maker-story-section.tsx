import MakerStoryBlock from '@/features/editorial/components/maker-story-block';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import { getMakerStories } from '@/features/editorial/services/editorial';
import styles from './maker-story-section.module.scss';

/**
 * The one block on Home with no derivable source — authored prose, written per shop and edited in
 * the Supabase dashboard. Absent until somebody writes one.
 */
export default async function MakerStorySection() {
  const [story] = await getMakerStories(1);
  if (!story) return null;

  return (
    <Band tone="raised" space="lg" as="section" aria-labelledby="home-maker-story">
      <Container>
        {/* Same gap as the shop feature: MakerStoryBlock renders a blockquote and a narrative but
            no heading, so the section had a name only for assistive tech and nothing in the
            document outline. It is an editorial story — a maker in their own words — not a
            testimonial, and the heading says so. */}
        <div className={styles.head}>
          <h2 id="home-maker-story" className={styles.title}>
            From the bench
          </h2>
        </div>
        <MakerStoryBlock
          quote={story.quote}
          author={story.author}
          shopName={story.shopName}
          image={story.imageUrl}
          imageCaption={story.imageCaption ?? undefined}
          narrative={story.narrative}
          ctaLabel="Visit the shop"
          ctaHref={`/shop/${story.shopSlug}`}
        />
      </Container>
    </Band>
  );
}
