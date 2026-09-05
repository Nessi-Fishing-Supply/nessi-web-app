import InlineBanner from '@/components/indicators/inline-banner';
import type { MessageWithSender } from '@/features/messaging/types/message';
import styles from './message-node.module.scss';

interface MessageNodeProps {
  message: MessageWithSender;
}

export default function MessageNode({ message }: MessageNodeProps) {
  if (message.type === 'system') {
    return (
      <p className={styles.system} aria-label={`System message: ${message.content}`}>
        {message.content}
      </p>
    );
  }

  if (message.type === 'nudge') {
    return (
      <div className={styles.nudge}>
        {/* announce="none" is load-bearing: the surrounding MessageThread is already
            role="log" aria-live="polite", so a banner with its own live region nests
            one inside another and every nudge in the scrollback announces twice.
            The guidance is the description — the 13px semibold title slot is a label,
            not a place for a full sentence. */}
        <InlineBanner
          variant="info"
          announce="none"
          title="Heads up"
          description={message.content ?? ''}
        />
      </div>
    );
  }

  return null;
}
