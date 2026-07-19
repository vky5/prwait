// Heuristic normalizer: GitHub's profile "location" field is free text
// ("Kent, UK", "Columbus, Ohio", "Bengaluru", "" ) with no validation. This
// maps common forms to a canonical country name matching world-atlas's
// Natural Earth naming (used by the choropleth). It is necessarily
// approximate — unmatched or ambiguous text falls through to null, which
// the caller buckets as "unspecified."

// alias (lowercase) -> canonical country name (must match world-atlas properties.name)
const ALIASES: Record<string, string> = {
  // Country names & common short forms
  "usa": "United States of America", "u.s.a": "United States of America",
  "u.s.a.": "United States of America", "us": "United States of America",
  "u.s": "United States of America", "u.s.": "United States of America",
  "united states": "United States of America", "united states of america": "United States of America",
  "america": "United States of America",
  "uk": "United Kingdom", "u.k": "United Kingdom", "u.k.": "United Kingdom",
  "united kingdom": "United Kingdom", "england": "United Kingdom", "scotland": "United Kingdom",
  "wales": "United Kingdom", "northern ireland": "United Kingdom", "britain": "United Kingdom",
  "great britain": "United Kingdom",
  "uae": "United Arab Emirates", "united arab emirates": "United Arab Emirates",
  "россия": "Russia", "russia": "Russia", "russian federation": "Russia",
  "south korea": "South Korea", "korea": "South Korea", "republic of korea": "South Korea",
  "north korea": "North Korea",
  "czech republic": "Czechia", "czechia": "Czechia",
  "ivory coast": "Côte d'Ivoire",
  "netherlands": "Netherlands", "the netherlands": "Netherlands", "holland": "Netherlands",
  "prc": "China", "china": "China", "people's republic of china": "China",
  "hong kong": "Hong Kong", "hk": "Hong Kong",
  "macau": "Macao", "macao": "Macao",
  "taiwan": "Taiwan", "roc": "Taiwan",
  "brasil": "Brazil", "brazil": "Brazil",
  "deutschland": "Germany", "germany": "Germany",
  "india": "India", "bharat": "India",
  "vietnam": "Vietnam", "viet nam": "Vietnam",
  "türkiye": "Turkey", "turkiye": "Turkey", "turkey": "Turkey",
  "españa": "Spain", "spain": "Spain",
  "méxico": "Mexico", "mexico": "Mexico",
  "singapore": "Singapore", "sg": "Singapore",
};

const singleWordCountries = [
  "afghanistan", "albania", "algeria", "andorra", "angola", "argentina", "armenia",
  "australia", "austria", "azerbaijan", "bahamas", "bahrain", "bangladesh", "barbados",
  "belarus", "belgium", "belize", "benin", "bhutan", "bolivia", "botswana", "brunei",
  "bulgaria", "burundi", "cambodia", "cameroon", "canada", "chad", "chile", "colombia",
  "comoros", "congo", "croatia", "cuba", "cyprus", "denmark", "djibouti", "ecuador",
  "egypt", "eritrea", "estonia", "ethiopia", "fiji", "finland", "france", "gabon",
  "gambia", "georgia", "ghana", "greece", "greenland", "guatemala", "guinea", "guyana",
  "haiti", "honduras", "hungary", "iceland", "indonesia", "iran", "iraq", "ireland",
  "israel", "italy", "jamaica", "japan", "jordan", "kazakhstan", "kenya", "kosovo",
  "kuwait", "laos", "latvia", "lebanon", "lesotho", "liberia", "libya", "liechtenstein",
  "lithuania", "luxembourg", "macedonia", "madagascar", "malawi", "malaysia", "maldives",
  "mali", "malta", "mauritania", "mauritius", "moldova", "monaco", "mongolia",
  "montenegro", "morocco", "mozambique", "myanmar", "namibia", "nauru", "nepal",
  "nicaragua", "niger", "nigeria", "norway", "oman", "pakistan", "palau", "palestine",
  "panama", "paraguay", "peru", "philippines", "poland", "portugal", "qatar", "romania",
  "rwanda", "samoa", "senegal", "serbia", "seychelles", "slovakia", "slovenia", "somalia",
  "sudan", "suriname", "sweden", "switzerland", "syria", "tajikistan", "tanzania",
  "thailand", "togo", "tonga", "tunisia", "turkmenistan", "uganda", "ukraine", "uruguay",
  "uzbekistan", "vanuatu", "venezuela", "yemen", "zambia", "zimbabwe",
];
for (const name of singleWordCountries) {
  const canonical = name[0].toUpperCase() + name.slice(1);
  ALIASES[name] = canonical;
}

// US states (full names only — 2-letter codes are too ambiguous to guess
// reliably, e.g. "CA" collides with Canada).
const US_STATES = [
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut",
  "delaware", "florida", "hawaii", "idaho", "illinois", "indiana", "iowa",
  "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan",
  "minnesota", "mississippi", "missouri", "montana", "nebraska", "nevada",
  "new hampshire", "new jersey", "new mexico", "new york", "north carolina",
  "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island",
  "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont",
  "virginia", "washington", "west virginia", "wisconsin", "wyoming",
  "washington dc", "washington d.c.", "district of columbia",
];
for (const state of US_STATES) {
  ALIASES[state] = "United States of America";
}
// "Georgia" the US state vs. Georgia the country is a real, unresolvable
// ambiguity in free text — deliberately left out of US_STATES above so the
// bare word "Georgia" resolves to the country (set via singleWordCountries).

// Canadian provinces/territories, full names + common abbreviations.
const CANADA_ALIASES = [
  "ontario", "quebec", "québec", "british columbia", "alberta", "manitoba",
  "saskatchewan", "nova scotia", "new brunswick", "newfoundland", "pei",
  "prince edward island", "yukon", "nunavut", "northwest territories",
  "bc", "on, canada",
];
for (const alias of CANADA_ALIASES) ALIASES[alias] = "Canada";

// A modest set of major tech-hub cities where the country wouldn't
// otherwise be inferable from the string at all.
const CITY_TO_COUNTRY: Record<string, string> = {
  "bengaluru": "India", "bangalore": "India", "mumbai": "India", "delhi": "India",
  "hyderabad": "India", "pune": "India", "chennai": "India", "kolkata": "India",
  "gurgaon": "India", "gurugram": "India", "noida": "India",
  "san francisco": "United States of America", "new york city": "United States of America",
  "nyc": "United States of America", "seattle": "United States of America",
  "austin": "United States of America", "chicago": "United States of America",
  "boston": "United States of America", "los angeles": "United States of America",
  "atlanta": "United States of America", "denver": "United States of America",
  "miami": "United States of America", "dallas": "United States of America",
  "portland": "United States of America", "phoenix": "United States of America",
  "berlin": "Germany", "munich": "Germany", "hamburg": "Germany", "frankfurt": "Germany",
  "london": "United Kingdom", "manchester": "United Kingdom", "edinburgh": "United Kingdom",
  "paris": "France", "lyon": "France",
  "tokyo": "Japan", "osaka": "Japan",
  "shanghai": "China", "beijing": "China", "shenzhen": "China", "guangzhou": "China",
  "sao paulo": "Brazil", "são paulo": "Brazil", "rio de janeiro": "Brazil",
  "toronto": "Canada", "vancouver": "Canada", "montreal": "Canada", "montréal": "Canada",
  "sydney": "Australia", "melbourne": "Australia",
  "amsterdam": "Netherlands", "rotterdam": "Netherlands",
  "dublin": "Ireland", "stockholm": "Sweden", "warsaw": "Poland", "istanbul": "Turkey",
  "moscow": "Russia", "seoul": "South Korea", "jakarta": "Indonesia",
  "mexico city": "Mexico", "buenos aires": "Argentina", "lagos": "Nigeria",
  "nairobi": "Kenya", "cairo": "Egypt", "tel aviv": "Israel", "dubai": "United Arab Emirates",
  "abu dhabi": "United Arab Emirates",
};
Object.assign(ALIASES, CITY_TO_COUNTRY);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents for matching, aliases above keep both forms where it matters
    .replace(/[^\w\s,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Best-effort country match for a free-text GitHub location string, or
 * null if nothing recognizable was found. */
export function locationToCountry(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const normalized = normalize(raw);

  // Segments (comma-separated), checked last-first — the trailing segment
  // is more often the broad region ("Columbus, Ohio" -> check "Ohio" first).
  const segments = normalized.split(",").map((s) => s.trim()).filter(Boolean);
  for (const segment of [...segments].reverse()) {
    if (ALIASES[segment]) return ALIASES[segment];
  }

  // Multi-word aliases embedded anywhere in the string (no comma present).
  for (const [alias, country] of Object.entries(ALIASES)) {
    if (alias.includes(" ") && normalized.includes(alias)) return country;
  }

  // Single-word aliases as whole tokens.
  const words = normalized.split(/[\s,]+/);
  for (const word of words) {
    if (ALIASES[word]) return ALIASES[word];
  }

  return null;
}
