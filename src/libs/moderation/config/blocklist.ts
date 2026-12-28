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
  'paki',
  'jap',
];

/**
 * Sexual, trafficking, hateful and threatening language, refused everywhere. A space stands for any
 * separator or none, so "sex slave" also catches "sexslave" and "sex-slave"; `(a|b)` is a choice.
 */
export const BLOCKED_PHRASES: string[] = [
  // The phrases as well as the word: they also match run together ("sexslave").
  'slave',
  'sex slave',
  '(personal|human|house|child) slave',
  'slave (girl|boy|woman|auction|trade)',
  '(human|humans) for sale',
  '(human|sex|child) (trafficking|trafficker)',
  '(sex|sexual) (service|services|worker|toy|doll|tape|cam)',
  'sex (for|4) (money|cash|sale)',
  '(anal|oral|phone|gay|group|teen|underage) sex',
  '(have|having|had|want|wanna|wanting) sex',
  'sex with',
  '(naked|nude|horny|underage) (girl|girls|boy|boys|teen|teens|woman|women)',
  '(hooker|stripper|girl) for hire',
  'call girl',
  '(porn|porno|pornography|pornographic|pornhub)',
  '(blow|hand|rim) job',
  '(dildo|fleshlight|butt plug|anal beads|gangbang|cumshot|creampie|deepthroat|hentai|bestiality)',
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
  '(loli|lolicon)',
  'heil hitler',
  'sieg heil',
  'white (power|supremacy|supremacist)',
  'ku klux klan',
  'porch monkey',
  'camel jockey',
  '(kill|gas|exterminate) (all|the) (jews|muslims|arabs|blacks|whites|mexicans|asians|gays|immigrants|christians|women)',
  'death to (all|the)? (jews|muslims|arabs|blacks|whites|mexicans|asians|gays|immigrants|christians)',
  'hitler was right',
  '(kill|hang) (yourself|urself)',
  'kys',
  '(hope you|you should|go) die',
  'i (will|ll|am going to|m going to|am gonna|m gonna) (kill|murder|rape) you',
];

/**
 * Swearing and crude words, refused where the public reads it (listings, shops, profiles, reviews)
 * and let through in a private message: "the reel showed up like shit" is a buyer describing a
 * problem.
 */
export const PROFANITY: string[] = [
  '(mother)? fuck (s|ed|er|ers|in|ing|off|face|wit|head|up)?',
  '(fuk|fck|fvk|fvck|phuck|phuk) (s|ed|er|ers|in|ing|off|you)?',
  '(stfu|gtfo)',
  '(bull|horse|dip)? shit (s|ty|tier|head|show|hole|bag)?',
  '(son of a)? bitch (es|y|ing|in)?',
  '(biatch|beyotch)',
  '(ass|arse) (hole|holes|hat|wipe)',
  '(dumb|fat) ass',
  '(cock) (sucker|suckers|sucking)',
  '(dick) (head|heads)',
  '(suck|big|huge|my|your) (my|big)? (dick|dicks)',
  '(suck|big|huge|my|your) (my|big)? cock',
  '(tits|titties|boobs)',
  '(sex|anal|milf|milfs|horny|penis|vagina|cum|jizz)',
  '(neo)? nazi (s)?',
  'hitler',
  'homo',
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
  // Trailer and brake parts, and the big northern lakes people fly in to fish.
  'slave (cylinder|cylinders|pump|unit|kit|lake|lakes|river)',
  '(great|lesser) slave (lake)?',
  'master slave',
  // Flies and lures sold under these names.
  'sex dungeon',
  'bitch creek',
  'dick (nite|cabela)',
  'horny (toad|toads)',
  'anal (fin|fins)',
  'cock (hackle|hackles|feather|feathers|neck|saddle)',
  'homo sapiens',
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
