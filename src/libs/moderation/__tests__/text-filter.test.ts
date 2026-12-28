import { describe, it, expect } from 'vitest';
import { scanText, EXPLICIT_BLOCKLIST } from '@/libs/moderation';

describe('scanText', () => {
  describe('explicit language blocking', () => {
    it('blocks content containing a term from the explicit blocklist', () => {
      const term = EXPLICIT_BLOCKLIST[0];
      const result = scanText(`you are a ${term}`, 'message');
      expect(result.action).toBe('block');
      expect(result.filteredContent).toBeNull();
      expect(result.isFiltered).toBe(true);
      expect(result.originalContent).toBe(`you are a ${term}`);
    });

    it('blocks with an uppercase explicit term (case insensitive)', () => {
      const term = EXPLICIT_BLOCKLIST[0].toUpperCase();
      const result = scanText(`stop calling me a ${term}`, 'listing');
      expect(result.action).toBe('block');
      expect(result.filteredContent).toBeNull();
    });

    it('does not block a word that contains a blocklist term as a substring', () => {
      const result = scanText('we used to light firecrackers on the fourth', 'member');
      expect(result.action).not.toBe('block');
    });
  });

  describe('sexual, trafficking, hateful and threatening language', () => {
    it.each([
      'Personal Sex Slave',
      'sex slaves, two left',
      'slave girl for sale',
      'human trafficking',
      'child porn',
      'Amateur porn collection',
      'blow job kit',
      'escort services available',
      'send nudes',
      'white power',
      'kill yourself',
      'I will rape you',
      "i'll kill you",
      'cracker',
      'Sex Slave Bitch',
      'sexy slave',
      'slave master',
      'have sex with me',
      'underage girls',
      'girl for hire',
      'kill all jews',
      'death to muslims',
      'kys',
      'I hope you die',
    ])('blocks "%s" everywhere', (text) => {
      expect(scanText(text, 'listing').action).toBe('block');
      expect(scanText(text, 'message').action).toBe('block');
    });

    it.each(['niggers', 'whores', 'fags', 'retarded'])('blocks the inflected form "%s"', (text) => {
      expect(scanText(text, 'message').action).toBe('block');
    });
  });

  describe('disguised spellings', () => {
    it.each([
      'S3X SL4VE',
      'sex-slave',
      'sexslave',
      's e x slave',
      's.e.x s.l.a.v.e',
      'seeex slaaave',
      'séx slàve',
      'se\u200Bx sla\u200Bve',
      'p0rn',
      'wh0re!',
      'c*nt',
    ])('still blocks "%s"', (text) => {
      expect(scanText(text, 'listing').action).toBe('block');
    });
  });

  describe('profanity', () => {
    it.each([
      'hot sex',
      'horny milf',
      'big dick',
      'tits',
      'neo nazi',
      'Hitler',
      'fck this',
      'fvcking',
    ])('blocks "%s" where the public reads it', (text) => {
      expect(scanText(text, 'listing').action).toBe('block');
    });

    const swearing = ['this fucking reel', 'f*ck off', 'total bullshit', 'what a bitch', 'asshole'];

    it.each(swearing)('blocks "%s" where the public reads it', (text) => {
      for (const context of ['listing', 'shop', 'member', 'review'] as const) {
        expect(scanText(text, context).action).toBe('block');
      }
    });

    it.each(swearing)('lets "%s" through in a private message', (text) => {
      expect(scanText(text, 'message').action).toBe('pass');
    });
  });

  describe('fishing words that only look offensive', () => {
    it.each([
      'Strike King 1.5 squarebill, Sexy Shad',
      "Galloup's Sex Dungeon streamer, size 2",
      'Butt Monkey streamer',
      'Sweet Beaver soft plastics, 10 pack',
      'Trailer brake slave cylinder',
      'Great Slave Lake trophy trout photo',
      'Bitch Creek nymphs, size 8',
      'Zoom Horny Toad, watermelon',
      'Books on salmon anatomy: the anal fin',
      'Dick Cabela signed catalog',
      'Dick Nite spoons, lot of 6',
      'Rooster cock hackle, grizzly',
      'Stripper guide and tip top set',
      'Fly line stripping basket',
      'Snatch block for the winch',
      'Treble snatch hooks',
      'Pure fish porn: a wall of reels',
      'Fire cracker craw crankbait',
      'Tranny fluid for the outboard',
      'Coontail jig',
      'Fighting butt for a saltwater fly rod',
      'Unmolested vintage Ambassadeur 5000',
      "Women's waders for sale",
      'Life jackets for kids for sale',
      'Trying to buy my kid a first rod',
      'Unisex rain jacket, nude color line',
      'Rapala Shad Rap, Rappahannock River special',
      'Model S5X, 6ft6, 5** condition',
      'Two crackers left in the dry box',
      'White Power Pro braid, 30 lb',
      'White Power Pole anchor, 8 ft',
      'White Power Bait, two jars',
      'Bait spices and dip',
      'Stearns life vest, child, for sale',
      'Only fans of old reels will want this',
      'Outboard timing advance and retard lever',
      'A chink in the wader seam, patched',
      'Niger River perch print',
    ])('passes "%s"', (text) => {
      expect(scanText(text, 'listing').action).toBe('pass');
    });

    it('passes an accented first name that is only a slur without its accent', () => {
      expect(scanText('Kiké Hernández', 'member').action).toBe('pass');
    });
  });

  describe('PII redaction', () => {
    it('redacts a phone number', () => {
      const result = scanText('my number is 555-123-4567', 'listing');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('555-123-4567');
      expect(result.filteredContent).toContain('[removed]');
      expect(result.isFiltered).toBe(true);
    });

    it('redacts an email address', () => {
      const result = scanText('email me at test@gmail.com', 'shop');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('test@gmail.com');
      expect(result.filteredContent).toContain('[removed]');
    });

    it('redacts a street address', () => {
      const result = scanText('I live at 123 Main Street', 'member');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('123 Main Street');
      expect(result.filteredContent).toContain('[removed]');
    });

    it('redacts a credit card number that passes Luhn validation', () => {
      const result = scanText('my card is 4111 1111 1111 1111', 'message');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('4111 1111 1111 1111');
      expect(result.filteredContent).toContain('[removed]');
    });

    it('does not redact a 16-digit number that fails Luhn validation', () => {
      const result = scanText('tracking number 1234 5678 9012 3456', 'listing');
      expect(result.action).not.toBe('redact');
    });

    it('redacts multiple PII instances in the same content', () => {
      const result = scanText('call me at 555-123-4567 or email john@example.com', 'member');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('555-123-4567');
      expect(result.filteredContent).not.toContain('john@example.com');
      const matches = result.filteredContent?.match(/\[removed\]/g) ?? [];
      expect(matches.length).toBeGreaterThanOrEqual(2);
    });

    it.each([
      'Vintage Mitchell 300 Spinning Reel is on its way (UPS).',
      'All 5 rods are on the way',
      'I have 2 reels and a trolling drive',
      'Put 10 lures in one place',
      'Needs a 2 inch drive socket',
    ])('does not mistake "%s" for a street address', (text) => {
      expect(scanText(text, 'message').action).not.toBe('redact');
    });

    it.each(['meet at 88 Old Mill Road', '1420 NW Lake Shore Dr', '7 Fishermans Way'])(
      'still redacts the address in "%s"',
      (text) => {
        expect(scanText(text, 'message').filteredContent).toContain('[removed]');
      },
    );

    it('redacts an address with mixed-case street suffix', () => {
      const result = scanText('come by 123 Oak Ave sometime', 'shop');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).not.toContain('123 Oak Ave');
      expect(result.filteredContent).toContain('[removed]');
    });
  });

  describe('off-platform detection', () => {
    it('nudges when content contains "text me"', () => {
      const result = scanText('text me at my number', 'message');
      expect(result.action).toBe('nudge_off_platform');
      expect(result.nudgeType).toBe('off_platform');
      expect(result.isFiltered).toBe(false);
    });

    it('nudges when content mentions venmo', () => {
      const result = scanText('just venmo me the money', 'message');
      expect(result.action).toBe('nudge_off_platform');
      expect(result.nudgeType).toBe('off_platform');
    });

    it('nudges when content says "meet in person"', () => {
      const result = scanText("let's meet in person to hand it off", 'message');
      expect(result.action).toBe('nudge_off_platform');
      expect(result.nudgeType).toBe('off_platform');
    });
  });

  describe('price negotiation detection', () => {
    it('nudges when content says "would you take"', () => {
      const result = scanText('would you take $50 for it?', 'message');
      expect(result.action).toBe('nudge_negotiation');
      expect(result.nudgeType).toBe('negotiation');
      expect(result.isFiltered).toBe(false);
    });

    it('nudges when content asks for "best price"', () => {
      const result = scanText("what's your best price?", 'message');
      expect(result.action).toBe('nudge_negotiation');
      expect(result.nudgeType).toBe('negotiation');
    });

    it('nudges when content says "i can do $X"', () => {
      const result = scanText('I can do $35 for it', 'message');
      expect(result.action).toBe('nudge_negotiation');
      expect(result.nudgeType).toBe('negotiation');
    });

    it('does not nudge on a standalone dollar amount without negotiation phrasing', () => {
      const result = scanText('the listing is $200', 'listing');
      expect(result.action).toBe('pass');
    });

    it('does not nudge on casual "how about" without a dollar amount', () => {
      const result = scanText('how about the condition of the reel?', 'message');
      expect(result.action).toBe('pass');
    });
  });

  describe('clean content', () => {
    it('passes neutral content without modification', () => {
      const input = 'hey, is this rod still available?';
      const result = scanText(input, 'listing');
      expect(result.action).toBe('pass');
      expect(result.isFiltered).toBe(false);
      expect(result.filteredContent).toBe(input);
      expect(result.originalContent).toBe(input);
    });

    it('passes a general question about condition', () => {
      const input = 'Great condition! When was this last used?';
      const result = scanText(input, 'message');
      expect(result.action).toBe('pass');
      expect(result.isFiltered).toBe(false);
      expect(result.filteredContent).toBe(input);
    });
  });

  describe('edge cases', () => {
    it('passes an empty string', () => {
      const result = scanText('', 'listing');
      expect(result.action).toBe('pass');
      expect(result.filteredContent).toBe('');
    });

    it('passes a whitespace-only string', () => {
      const result = scanText('   ', 'member');
      expect(result.action).toBe('pass');
    });

    it('handles repeated calls with the same PII type (stateful regex regression)', () => {
      const r1 = scanText('call 555-111-2222', 'message');
      const r2 = scanText('call 555-333-4444', 'message');
      expect(r1.action).toBe('redact');
      expect(r2.action).toBe('redact');
      expect(r2.filteredContent).not.toContain('555-333-4444');
    });
  });

  describe('priority ordering', () => {
    it('returns block when content has both explicit language and PII', () => {
      const term = EXPLICIT_BLOCKLIST[0];
      const result = scanText(`call ${term} at 555-123-4567`, 'message');
      expect(result.action).toBe('block');
      expect(result.filteredContent).toBeNull();
    });

    it('returns redact when content has both PII and an off-platform phrase', () => {
      const result = scanText('my number is 555-123-4567, just venmo me', 'message');
      expect(result.action).toBe('redact');
      expect(result.filteredContent).toContain('[removed]');
    });
  });

  describe('context passthrough', () => {
    it('preserves context on block action', () => {
      const term = EXPLICIT_BLOCKLIST[0];
      const result = scanText(term, 'listing');
      expect(result.context).toBe('listing');
      expect(result.action).toBe('block');
    });

    it('preserves context on redact action', () => {
      const result = scanText('call 555-123-4567', 'shop');
      expect(result.context).toBe('shop');
      expect(result.action).toBe('redact');
    });
  });
});
