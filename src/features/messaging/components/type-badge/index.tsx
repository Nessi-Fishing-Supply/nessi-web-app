import Pill from '@/components/indicators/pill';
import type { ThreadType } from '@/features/messaging/types/thread';

interface TypeBadgeProps {
  type: ThreadType;
  className?: string;
}

/** The same words as the inbox tabs (Questions, Offers, People, Requests), in the singular. */
const TYPE_MAP: Record<
  ThreadType,
  { color: 'primary' | 'secondary' | 'warning' | 'default'; label: string }
> = {
  inquiry: { color: 'primary', label: 'Question' },
  offer: { color: 'warning', label: 'Offer' },
  direct: { color: 'default', label: 'Direct' },
  custom_request: { color: 'secondary', label: 'Request' },
};

export default function TypeBadge({ type, className }: TypeBadgeProps) {
  const { color, label } = TYPE_MAP[type];
  return (
    <Pill color={color} className={className}>
      {label}
    </Pill>
  );
}
