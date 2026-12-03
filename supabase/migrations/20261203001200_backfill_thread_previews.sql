-- ============================================================
-- Accepted-offer lines and thread previews (2026-12-03)
--
-- 20261203000900 rewrote the accepted-offer system line in `messages` to the neutral wording
-- (`acceptedOfferMessage` in src/features/messaging/utils/offer-validation.ts), but:
--
-- 1. only the "The buyer has N hours ..." form. An older form, "The price is held for checkout
--    for N hours.", is still in `messages`, and accepting does not hold the item;
-- 2. not the copy of the line in `message_threads.last_message_preview`, so the inbox still read
--    "The buyer has 4 hours ..." on those conversations.
--
-- Both old forms become the current line, keeping the amount and the hours. Then every thread
-- whose preview is an accepted-offer line is rebuilt from its latest message with text, truncated
-- exactly as `createMessageServer` truncates (first 100 characters, then "..."). New previews are
-- written from the message content, which is already the neutral line. Idempotent.
-- ============================================================

UPDATE public.messages
SET content = regexp_replace(
  content,
  '^(Offer of \$[0-9.,]+ accepted\.) The price is held for checkout for ([0-9]+) hours\.$',
  '\1 This price is good for \2 hours. The item stays for sale until someone checks out.'
)
WHERE type = 'system'
  AND content ~ '^Offer of \$[0-9.,]+ accepted\. The price is held for checkout for [0-9]+ hours\.$';

UPDATE public.message_threads t
SET last_message_preview = (
  SELECT CASE
      WHEN length(m.content) > 100 THEN left(m.content, 100) || '...'
      ELSE m.content
    END
  FROM public.messages m
  WHERE m.thread_id = t.id
    AND m.content IS NOT NULL
  ORDER BY m.created_at DESC
  LIMIT 1
)
WHERE t.last_message_preview LIKE 'Offer of % accepted.%'
  AND EXISTS (
    SELECT 1 FROM public.messages m WHERE m.thread_id = t.id AND m.content IS NOT NULL
  );
