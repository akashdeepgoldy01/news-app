// Country config for the trending-news switcher.
// To add / remove / rename a country, edit this file only — the app reads
// from here on startup and regenerates the popover automatically.
//
// Key   : short country code used in localStorage and as a DOM data attribute.
// label : display name shown in the header and popover.
// locale: ISO country code used in Google News `gl=` and `ceid=` params.
// lang  : BCP-47 language tag used in Google News `hl=` param. For non-English
//         countries, use "en" to get English-language coverage about that
//         country (Google returns results from English outlets targeting that
//         region).
//
// The first entry here is the default country if none has been saved yet.

const COUNTRIES = {
  IN: { label: 'India',         locale: 'IN', lang: 'en-IN' },
  US: { label: 'United States', locale: 'US', lang: 'en-US' },
  // "Europe" uses the UK Google News edition as a proxy — the UK has the
  // strongest English-language European news coverage. Swap locale/lang here
  // later if you want real pan-European aggregation.
  EU: { label: 'Europe',        locale: 'GB', lang: 'en-GB' },
};
