import HeroLoading from '@/features/shell/components/route-loading/hero-loading';

import buying from './buying-page.module.scss';

/** How buying works while it loads: the hero's plate, then the five steps on the page's own grid. */
export default function Loading() {
  return <HeroLoading steps={5} gridClassName={buying.steps} />;
}
