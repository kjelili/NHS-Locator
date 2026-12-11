/**
 * Towns and cities that get their own search-engine pages
 * (e.g. /pharmacies-open-late/newcastle-upon-tyne), generated at build time
 * from the daily health-data snapshot by scripts/town-pages.ts.
 * Coordinates are approximate town centres.
 */
export interface Town {
  slug: string;
  name: string;
  nation: 'England' | 'Scotland' | 'Wales' | 'Northern Ireland';
  lat: number;
  lon: number;
  /** Search radius in km around the centre (bigger cities get more) */
  radiusKm?: number;
}

export const TOWNS: Town[] = [
  // England
  { slug: 'london', name: 'London', nation: 'England', lat: 51.5074, lon: -0.1278, radiusKm: 4 },
  { slug: 'birmingham', name: 'Birmingham', nation: 'England', lat: 52.4862, lon: -1.8904, radiusKm: 6 },
  { slug: 'manchester', name: 'Manchester', nation: 'England', lat: 53.4808, lon: -2.2426, radiusKm: 6 },
  { slug: 'liverpool', name: 'Liverpool', nation: 'England', lat: 53.4084, lon: -2.9916, radiusKm: 6 },
  { slug: 'leeds', name: 'Leeds', nation: 'England', lat: 53.8008, lon: -1.5491, radiusKm: 6 },
  { slug: 'sheffield', name: 'Sheffield', nation: 'England', lat: 53.3811, lon: -1.4701, radiusKm: 6 },
  { slug: 'bristol', name: 'Bristol', nation: 'England', lat: 51.4545, lon: -2.5879, radiusKm: 6 },
  { slug: 'newcastle-upon-tyne', name: 'Newcastle upon Tyne', nation: 'England', lat: 54.9783, lon: -1.6178 },
  { slug: 'gateshead', name: 'Gateshead', nation: 'England', lat: 54.9527, lon: -1.6034 },
  { slug: 'sunderland', name: 'Sunderland', nation: 'England', lat: 54.9069, lon: -1.3838 },
  { slug: 'durham', name: 'Durham', nation: 'England', lat: 54.7761, lon: -1.5733 },
  { slug: 'middlesbrough', name: 'Middlesbrough', nation: 'England', lat: 54.5742, lon: -1.235 },
  { slug: 'carlisle', name: 'Carlisle', nation: 'England', lat: 54.8925, lon: -2.9329 },
  { slug: 'york', name: 'York', nation: 'England', lat: 53.96, lon: -1.0873 },
  { slug: 'hull', name: 'Hull', nation: 'England', lat: 53.7676, lon: -0.3274 },
  { slug: 'bradford', name: 'Bradford', nation: 'England', lat: 53.796, lon: -1.7594 },
  { slug: 'preston', name: 'Preston', nation: 'England', lat: 53.7632, lon: -2.7031 },
  { slug: 'blackpool', name: 'Blackpool', nation: 'England', lat: 53.8175, lon: -3.0357 },
  { slug: 'bolton', name: 'Bolton', nation: 'England', lat: 53.5769, lon: -2.4282 },
  { slug: 'stoke-on-trent', name: 'Stoke-on-Trent', nation: 'England', lat: 53.0027, lon: -2.1794 },
  { slug: 'lincoln', name: 'Lincoln', nation: 'England', lat: 53.2307, lon: -0.5406 },
  { slug: 'nottingham', name: 'Nottingham', nation: 'England', lat: 52.9548, lon: -1.1581 },
  { slug: 'derby', name: 'Derby', nation: 'England', lat: 52.9225, lon: -1.4746 },
  { slug: 'leicester', name: 'Leicester', nation: 'England', lat: 52.6369, lon: -1.1398 },
  { slug: 'wolverhampton', name: 'Wolverhampton', nation: 'England', lat: 52.5862, lon: -2.1288 },
  { slug: 'coventry', name: 'Coventry', nation: 'England', lat: 52.4068, lon: -1.5197 },
  { slug: 'peterborough', name: 'Peterborough', nation: 'England', lat: 52.5695, lon: -0.2405 },
  { slug: 'norwich', name: 'Norwich', nation: 'England', lat: 52.6309, lon: 1.2974 },
  { slug: 'cambridge', name: 'Cambridge', nation: 'England', lat: 52.2053, lon: 0.1218 },
  { slug: 'ipswich', name: 'Ipswich', nation: 'England', lat: 52.0567, lon: 1.1482 },
  { slug: 'northampton', name: 'Northampton', nation: 'England', lat: 52.2405, lon: -0.9027 },
  { slug: 'milton-keynes', name: 'Milton Keynes', nation: 'England', lat: 52.0406, lon: -0.7594 },
  { slug: 'luton', name: 'Luton', nation: 'England', lat: 51.8787, lon: -0.42 },
  { slug: 'oxford', name: 'Oxford', nation: 'England', lat: 51.752, lon: -1.2577 },
  { slug: 'gloucester', name: 'Gloucester', nation: 'England', lat: 51.8642, lon: -2.2382 },
  { slug: 'swindon', name: 'Swindon', nation: 'England', lat: 51.5558, lon: -1.7797 },
  { slug: 'reading', name: 'Reading', nation: 'England', lat: 51.4543, lon: -0.9781 },
  { slug: 'brighton', name: 'Brighton', nation: 'England', lat: 50.8225, lon: -0.1372 },
  { slug: 'southampton', name: 'Southampton', nation: 'England', lat: 50.9097, lon: -1.4044 },
  { slug: 'portsmouth', name: 'Portsmouth', nation: 'England', lat: 50.8198, lon: -1.088 },
  { slug: 'bournemouth', name: 'Bournemouth', nation: 'England', lat: 50.7192, lon: -1.8808 },
  { slug: 'exeter', name: 'Exeter', nation: 'England', lat: 50.7184, lon: -3.5339 },
  { slug: 'plymouth', name: 'Plymouth', nation: 'England', lat: 50.3755, lon: -4.1427 },
  // Scotland
  { slug: 'edinburgh', name: 'Edinburgh', nation: 'Scotland', lat: 55.9533, lon: -3.1883, radiusKm: 6 },
  { slug: 'glasgow', name: 'Glasgow', nation: 'Scotland', lat: 55.8642, lon: -4.2518, radiusKm: 6 },
  { slug: 'aberdeen', name: 'Aberdeen', nation: 'Scotland', lat: 57.1497, lon: -2.0943 },
  { slug: 'dundee', name: 'Dundee', nation: 'Scotland', lat: 56.462, lon: -2.9707 },
  { slug: 'inverness', name: 'Inverness', nation: 'Scotland', lat: 57.4778, lon: -4.2247 },
  { slug: 'stirling', name: 'Stirling', nation: 'Scotland', lat: 56.1165, lon: -3.9369 },
  { slug: 'perth', name: 'Perth', nation: 'Scotland', lat: 56.395, lon: -3.4308 },
  // Wales
  { slug: 'cardiff', name: 'Cardiff', nation: 'Wales', lat: 51.4816, lon: -3.1791, radiusKm: 6 },
  { slug: 'swansea', name: 'Swansea', nation: 'Wales', lat: 51.6214, lon: -3.9436 },
  { slug: 'newport', name: 'Newport', nation: 'Wales', lat: 51.5842, lon: -2.9977 },
  { slug: 'wrexham', name: 'Wrexham', nation: 'Wales', lat: 53.0466, lon: -2.9925 },
  { slug: 'bangor', name: 'Bangor', nation: 'Wales', lat: 53.2274, lon: -4.1293 },
  // Northern Ireland
  { slug: 'belfast', name: 'Belfast', nation: 'Northern Ireland', lat: 54.5973, lon: -5.9301, radiusKm: 6 },
  { slug: 'derry-londonderry', name: 'Derry/Londonderry', nation: 'Northern Ireland', lat: 54.9966, lon: -7.3086 },
  { slug: 'lisburn', name: 'Lisburn', nation: 'Northern Ireland', lat: 54.5162, lon: -6.058 },
  { slug: 'newry', name: 'Newry', nation: 'Northern Ireland', lat: 54.1751, lon: -6.3402 },
];
