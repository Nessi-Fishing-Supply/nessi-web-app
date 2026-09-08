import MakerStoryBlock from '@/features/editorial/components/maker-story-block';
import { getMakerStories } from '@/features/editorial/services/editorial';

/**
 * The one block on Home with no derivable source — authored prose, written per shop and edited in
 * the Supabase dashboard. Absent until somebody writes one.
 */
export default async function MakerStorySection() {
  const [story] = await getMakerStories(1);
  if (!story) return null;

  return (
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
  );
}
