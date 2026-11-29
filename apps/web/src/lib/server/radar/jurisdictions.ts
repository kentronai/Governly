/**
 * Every jurisdiction AI Radar must watch. Added to radar_coverage at the start of each run
 * (never overwriting operator edits); a new row has no sources, so the agent finds the
 * official pages itself (discoverSources). Grow coverage here, not by hand-written SQL.
 */
const US_STATES = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut",
  "Delaware", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas",
  "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
  "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
  "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon",
  "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah",
  "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
];

// [name, region, tier]
const COUNTRIES: [string, string, 1 | 2][] = [
  ["India", "Asia-Pacific", 1], ["Vietnam", "Asia-Pacific", 1], ["Japan", "Asia-Pacific", 1],
  ["South Korea", "Asia-Pacific", 1], ["Singapore", "Asia-Pacific", 1], ["Australia", "Asia-Pacific", 2],
  ["New Zealand", "Asia-Pacific", 2], ["Indonesia", "Asia-Pacific", 2], ["Malaysia", "Asia-Pacific", 2],
  ["Thailand", "Asia-Pacific", 2], ["Philippines", "Asia-Pacific", 2], ["Taiwan", "Asia-Pacific", 2],
  ["Hong Kong", "Asia-Pacific", 2], ["Pakistan", "Asia-Pacific", 2], ["Bangladesh", "Asia-Pacific", 2],
  ["Sri Lanka", "Asia-Pacific", 2], ["Kazakhstan", "Asia-Pacific", 2],
  ["Germany", "Europe", 2], ["France", "Europe", 2], ["Italy", "Europe", 2], ["Spain", "Europe", 2],
  ["Netherlands", "Europe", 2], ["Ireland", "Europe", 2], ["Belgium", "Europe", 2], ["Poland", "Europe", 2],
  ["Sweden", "Europe", 2], ["Denmark", "Europe", 2], ["Finland", "Europe", 2], ["Norway", "Europe", 2],
  ["Austria", "Europe", 2], ["Portugal", "Europe", 2], ["Czech Republic", "Europe", 2],
  ["Switzerland", "Europe", 2], ["Ukraine", "Europe", 2], ["Turkey", "Europe", 2],
  ["Mexico", "Latin America", 2], ["Argentina", "Latin America", 2], ["Chile", "Latin America", 2],
  ["Colombia", "Latin America", 2], ["Peru", "Latin America", 2], ["Uruguay", "Latin America", 2],
  ["United Arab Emirates", "Middle East", 2], ["Qatar", "Middle East", 2], ["Israel", "Middle East", 2],
  ["Bahrain", "Middle East", 2], ["Oman", "Middle East", 2], ["Jordan", "Middle East", 2],
  ["Egypt", "Africa", 2], ["Nigeria", "Africa", 2], ["Kenya", "Africa", 2], ["South Africa", "Africa", 2],
  ["Rwanda", "Africa", 2], ["Ghana", "Africa", 2], ["Morocco", "Africa", 2], ["Mauritius", "Africa", 2],
];

export const RADAR_JURISDICTIONS = [
  ...US_STATES.map((s) => ({
    jurisdictionName: `United States — ${s}`,
    tier: 2,
    region: "North America",
    country: "United States",
    state: s,
    instrumentsTracked: "State AI laws (incl. chatbot/companion safety, frontier AI, automated decisions) and privacy laws",
  })),
  ...COUNTRIES.map(([name, region, tier]) => ({
    jurisdictionName: name,
    tier,
    region,
    country: name,
    state: null,
    instrumentsTracked: "National AI law, AI and data-protection regulations, regulator guidance",
  })),
  {
    jurisdictionName: "ISO / IEC (AI standards)",
    tier: 2,
    region: "Global",
    country: "International",
    state: null,
    instrumentsTracked: "ISO/IEC JTC 1/SC 42 AI standards, AI cybersecurity standards (e.g. ISO/IEC 27090)",
  },
];
