-- ============================================================
-- Buyer verification fixes (2026-12-03)
--
-- 1. auth_link_email_matches(): lets /api/auth/callback check, BEFORE spending an emailed link's
--    one-time token, that the address the member typed (or the link named) is the account the
--    token belongs to. Links sent before the templates carried `email`, or by an auth server still
--    on the old template, have no email: the confirm page now asks for it, and a wrong address is
--    refused without consuming the token, so the member can correct it.
--    Service role only: it reveals nothing to anyone who does not already hold the token hash.
--
-- 2. The accepted-offer system line was written for the seller ("The buyer has 4 hours ...") and
--    both people read it. Existing rows get the neutral wording new ones are written with
--    (`acceptedOfferMessage` in src/features/messaging/utils/offer-validation.ts).
-- ============================================================

CREATE OR REPLACE FUNCTION public.auth_link_email_matches(p_token_hash text, p_email text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_relates_to text;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash = '' THEN
    RETURN 'unknown';
  END IF;

  -- A PKCE-flow token is stored with a `pkce_` prefix; a link may carry it with or without.
  SELECT t.relates_to INTO v_relates_to
  FROM auth.one_time_tokens t
  WHERE t.token_type IN ('confirmation_token', 'recovery_token', 'email_change_token_new',
                         'email_change_token_current')
    AND (t.token_hash = p_token_hash
         OR t.token_hash = 'pkce_' || p_token_hash
         OR 'pkce_' || t.token_hash = p_token_hash)
  LIMIT 1;

  IF v_relates_to IS NULL THEN
    RETURN 'unknown';          -- expired, already used, or never issued
  END IF;

  IF lower(trim(v_relates_to)) = lower(trim(coalesce(p_email, ''))) THEN
    RETURN 'match';
  END IF;
  RETURN 'mismatch';
END;
$$;

REVOKE ALL ON FUNCTION public.auth_link_email_matches(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_link_email_matches(text, text) TO service_role;

UPDATE public.messages
SET content = regexp_replace(
  content,
  'The buyer has ([0-9]+) hours to check out at this price\.',
  'The price is held for checkout for \1 hours.'
)
WHERE type = 'system'
  AND content LIKE '%The buyer has % hours to check out at this price.';
