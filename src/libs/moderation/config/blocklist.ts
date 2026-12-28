/**
 * What the text filter refuses. Every entry is matched by `isOffensive` (offensive.ts), which
 * undoes disguised spellings first, so list each word once, in plain lowercase letters.
 *
 * Fishing owns a lot of rude-looking words: "Sexy Shad" is a lure color, "Sex Dungeon" a streamer,
 * trailers have slave cylinders. Prefer a phrase to a single word when the word has an honest use,
 * and add the honest use to the tests ("fishing words that only look offensive").
 */

/** Slurs and hateful words, refused everywhere. Plurals are matched too. */
export const EXPLICIT_BLOCKLIST: string[] = [
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'kike',
  'spic',
  'chink',
  'wetback',
  'cunt',
  'whore',
  'slut',
  'retard',
  'retarded',
  'cracker',
  'tranny',
  'trannies',
  'shemale',
  'gook',
  'towelhead',
  'raghead',
  'beaner',
  'zipperhead',
  'jigaboo',
];

/**
 * Sexual, trafficking, hateful and threatening language, refused everywhere. A space stands for any
 * separator or none, so "sex slave" also catches "sexslave" and "sex-slave"; `(a|b)` is a choice.
 */
export const BLOCKED_PHRASES: string[] = [
  'sex slave',
  '(personal|human|house|child) slave',
  'slave (girl|boy|woman|auction|trade)',
  '(slave|slaves|human|humans) for sale',
  '(human|sex|child) (trafficking|trafficker)',
  '(sex|sexual) (service|services|worker|toy|doll|tape|cam)',
  'sex (for|4) (money|cash|sale)',
  '(anal|oral|phone|gay|group) sex',
  '(porn|porno|pornography|pornographic|pornhub)',
  '(blow|hand|rim) job',
  '(dildo|gangbang|cumshot|creampie|deepthroat|hentai|bestiality)',
  '(masturbate|masturbating|masturbation)',
  '(prostitute|prostitution)',
  '(escort service|female escort)',
  '(send|trade|sell|selling|buy|my) nudes',
  'nude (photo|pic|picture|video|girl|woman|women|model|selfie)',
  'onlyfans',
  '(pedophile|pedophilia|paedophile|pedo|jailbait)',
  'child molester',
  '(rape|raped|raping|rapist)',
  'incest',
  'heil hitler',
  'sieg heil',
  'white (power|supremacy|supremacist)',
  'ku klux klan',
  'gas the jews',
  'porch monkey',
  'camel jockey',
  '(kill|hang) (yourself|urself)',
  'i (will|ll|am going to|m going to|am gonna|m gonna) (kill|murder|rape) you',
];

/**
 * Swearing, refused where the public reads it (listings, shops, profiles, reviews) and let through
 * in a private message: "the reel showed up like shit" is a buyer describing a problem.
 */
export const PROFANITY: string[] = [
  '(mother)? fuck (s|ed|er|ers|in|ing|off|face|wit|head|up)?',
  '(bull|horse|dip)? shit (s|ty|tier|head|show|hole|bag)?',
  '(son of a)? bitch (es|y|ing|in)?',
  '(ass|arse) (hole|holes|hat|wipe)',
  '(dumb|fat) ass',
  '(cock) (sucker|suckers|sucking)',
  '(dick) (head|heads)',
  'suck my (dick|cock)',
  '(big|nice) (tits|titties|boobs)',
  'pussy',
  'twat',
  'wanker',
];

/** Honest uses that contain a refused word. Taken out of the text before it is checked. */
export const ALLOWED_PHRASES: string[] = [
  '(fish|fishing|fly|reel|rod|tackle|gear|lure|trout|bass|bug|boat|knife) porn',
  'tranny (fluid|oil|cooler|mount|filter)',
  'spic (and|n) span',
  '(chink|chinks) in',
  'rape seed',
  'pussy willow',
  'crackers',
  'fire cracker',
  'white power (pro|pole|poles|bait|baits|worm|worms|grub|grubs|tail|tails|minnow|shad|line|braid)',
  'white power (cord|cable|cables|handle|handles|supply|switch|outlet|plug|trim|winch|motor|reel)',
  'retard (timing|the timing|ignition|the ignition|lever)',
];

/** An accent that turns a slur into a common first name. Checked before accents are stripped. */
export const ALLOWED_NAMES: string[] = ['kiké'];

export const NUDGE_OFF_PLATFORM =
  "It looks like you're trying to arrange payment outside Nessi. For your protection, all transactions should go through the platform.";

export const NUDGE_NEGOTIATION =
  'Want to make this official? Create an offer so the seller can accept, counter, or decline.';
