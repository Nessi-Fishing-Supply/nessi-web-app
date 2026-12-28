/**
 * The fishing styles that are common in each state, for step 2 of the picker.
 *
 * Once a visitor has said where they fish, these styles are listed first and marked "Popular in
 * <state>". That is all this file does. It is a suggestion the visitor can see and ignore: nothing
 * here is ever pre-selected, inferred silently, scored or stored. Only what they press is kept.
 *
 * Up to three style ids per state (ids from `fishing-styles.ts`), most characteristic first. A
 * judgment call per state, not data; correct a line when someone who fishes there says it is wrong.
 */
export const POPULAR_STYLES_BY_STATE: Readonly<Record<string, readonly string[]>> = {
  AL: ['bass', 'catfish', 'panfish'],
  AK: ['salmon', 'fly', 'ice'],
  AZ: ['bass', 'trout', 'catfish'],
  AR: ['bass', 'trout', 'panfish'],
  CA: ['bass', 'trout', 'offshore'],
  CO: ['fly', 'trout', 'ice'],
  CT: ['inshore', 'trout', 'bass'],
  DE: ['inshore', 'bass', 'panfish'],
  DC: ['bass', 'catfish'],
  FL: ['inshore', 'bass', 'offshore'],
  GA: ['bass', 'catfish', 'inshore'],
  HI: ['offshore', 'inshore'],
  ID: ['fly', 'trout', 'salmon'],
  IL: ['bass', 'catfish', 'panfish'],
  IN: ['bass', 'panfish', 'catfish'],
  IA: ['walleye', 'catfish', 'panfish'],
  KS: ['catfish', 'bass', 'panfish'],
  KY: ['bass', 'catfish', 'panfish'],
  LA: ['inshore', 'bass', 'catfish'],
  ME: ['trout', 'fly', 'ice'],
  MD: ['inshore', 'bass', 'catfish'],
  MA: ['inshore', 'trout', 'bass'],
  MI: ['walleye', 'salmon', 'ice'],
  MN: ['walleye', 'ice', 'musky'],
  MS: ['bass', 'catfish', 'panfish'],
  MO: ['bass', 'catfish', 'trout'],
  MT: ['fly', 'trout'],
  NE: ['walleye', 'catfish', 'bass'],
  NV: ['trout', 'bass'],
  NH: ['trout', 'fly', 'ice'],
  NJ: ['inshore', 'bass', 'offshore'],
  NM: ['trout', 'fly', 'bass'],
  NY: ['bass', 'trout', 'salmon'],
  NC: ['bass', 'inshore', 'trout'],
  ND: ['walleye', 'ice', 'musky'],
  OH: ['walleye', 'bass', 'panfish'],
  OK: ['bass', 'catfish', 'panfish'],
  OR: ['salmon', 'trout', 'fly'],
  PA: ['trout', 'bass', 'fly'],
  RI: ['inshore', 'offshore'],
  SC: ['bass', 'inshore', 'catfish'],
  SD: ['walleye', 'ice', 'panfish'],
  TN: ['bass', 'trout', 'catfish'],
  TX: ['bass', 'inshore', 'catfish'],
  UT: ['trout', 'fly', 'ice'],
  VT: ['trout', 'fly', 'ice'],
  VA: ['bass', 'inshore', 'catfish'],
  WA: ['salmon', 'trout', 'fly'],
  WV: ['trout', 'bass', 'musky'],
  WI: ['walleye', 'musky', 'ice'],
  WY: ['fly', 'trout', 'ice'],
};
