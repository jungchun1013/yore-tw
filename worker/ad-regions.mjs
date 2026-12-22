// No ad requests from CMP regions until a certified consent integration is configured.
// Only use Cloudflare's trusted request metadata, never a browser-supplied country.
const excluded = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB UK CH XX'.split(' '));
export function eligible(cf) {
  return /^[A-Z]{2}$/.test(cf?.country || '') && !excluded.has(cf.country) && !cf.isEUCountry;
}
