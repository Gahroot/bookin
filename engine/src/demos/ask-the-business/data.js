// Synthetic dataset for the "Ask the Business" demo. Every company, property, person, tenant, lender
// and number here is invented. Shaped like Triten OS facts: each assertion has a value, a valid time
// (when it was true), a known time (when we recorded it), a source, evidence and security labels.

export const COMPANY = 'Harborline Property Group (fictional)';
/** The dataset's "today": the latest known time. Fixed so answers are identical on every run. */
export const NOW = '2026-11-30';

// ---------------------------------------------------------------------------------------------
// Governance: roles hold labels. A predicate needs its scope label to be asked about at all; each
// assertion carries its evidence's labels, checked after resolution (resolve, then authorize).
export const ROLES = {
  asset_manager: { name: 'Asset Manager', labels: ['internal', 'leasing', 'operations', 'financial', 'debt', 'board', 'asset_management'] },
  leasing_agent: { name: 'Leasing Agent', labels: ['internal', 'leasing', 'operations'] },
};

export const SOURCES = {
  lender_document: 'Lender letter',
  executed_amendment: 'Executed lease amendment',
  broker_document: 'Insurance broker renewal',
  yardi: 'Yardi',
  monday: 'Monday board',
  insurance_schedule: 'Insurance schedule',
};

/** Per predicate: what it means, who may ask (scope), source authority (first wins) and freshness. */
export const PREDICATES = {
  occupancy: { label: 'Occupancy', unit: 'pct', scope: 'leasing', authority: ['yardi'], maxAgeDays: 45, note: 'From the month-end rent roll.' },
  delinquency: { label: 'Delinquency (>30 days, share of billed rent)', unit: 'pct', scope: 'leasing', authority: ['yardi'], maxAgeDays: 45 },
  in_place_rent: { label: 'In-place monthly rent', unit: 'usd', scope: 'leasing', authority: ['yardi'], maxAgeDays: 45 },
  units: { label: 'Unit / suite count', unit: 'count', scope: 'internal', authority: ['yardi', 'monday'] },
  noi_t12: { label: 'NOI, trailing 12 months', unit: 'usd', scope: 'financial', authority: ['yardi'], maxAgeDays: 120 },
  opex_vs_budget: { label: 'Operating expenses vs budget, year to date', unit: 'pct_signed', scope: 'financial', authority: ['yardi'], maxAgeDays: 120 },
  insurance_premium: { label: 'Annual insurance premium', unit: 'usd', scope: 'financial', authority: ['broker_document', 'insurance_schedule'] },
  loan_balance: { label: 'Senior loan balance', unit: 'usd', scope: 'debt', authority: ['yardi', 'monday'] },
  loan_maturity: { label: 'Senior loan maturity', unit: 'date', scope: 'debt', authority: ['lender_document', 'yardi', 'monday'] },
  dscr: { label: 'Debt service coverage (DSCR)', unit: 'x', scope: 'debt', authority: ['yardi'], maxAgeDays: 120 },
  lease_expiry: { label: 'Lease expiry', unit: 'date', scope: 'leasing', authority: ['executed_amendment', 'yardi'] },
  lease_rent: { label: 'Lease monthly base rent', unit: 'usd', scope: 'leasing', authority: ['executed_amendment', 'yardi'] },
};

// ---------------------------------------------------------------------------------------------
export const PEOPLE = {
  'Avery Placeholder': 'Asset Manager', 'Jordan Sample': 'Asset Manager', 'Morgan Fictus': 'Asset Manager',
  'Casey Demo': 'Asset Manager', 'Riley Mockwell': 'Asset Manager',
  'Sam Exemplar': 'Property Manager', 'Taylor Notreal': 'Property Manager', 'Drew Synthwell': 'Property Manager', 'Jamie Proxy': 'Property Manager',
};

const SNAPSHOTS = ['2026-05-31', '2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31'];
const SNAPSHOT_KNOWN = ['2026-06-05', '2026-07-06', '2026-08-05', '2026-09-04', '2026-10-05', '2026-11-04'];
const QUARTERS = [{ q: 'Q2', valid: '2026-06-30', known: '2026-07-20' }, { q: 'Q3', valid: '2026-09-30', known: '2026-10-20' }];

// occ/dq: six month-end rent rolls (May–Oct 2026). Financials: [Q2, Q3]; null = not posted.
const SPEC = [
  { id: 'P01', name: 'Lumen Court', market: 'Northvale', type: 'Multifamily', units: 148, unitWord: 'units', am: 'Avery Placeholder', pm: 'Sam Exemplar',
    occ: [95.3, 95.9, 96.6, 95.9, 96.6, 97.3], dq: [1.8, 1.6, 1.9, 1.7, 1.5, 1.4], fullRent: 251600,
    noi: [2410000, 2460000], opex: [-1.2, 0.8], dscr: [1.62, 1.65], ins: [148000, 166000],
    loan: { lender: 'Riverbend Mutual (fictional)', balance: 21400000, maturity: '2028-05-31', from: '2021-05-31' } },
  { id: 'P02', name: 'Quill Yards', market: 'Port Ember', type: 'Industrial', units: 12, unitWord: 'suites', sqft: 184000, am: 'Jordan Sample', pm: 'Drew Synthwell',
    occ: [100, 100, 100, 91.7, 91.7, 91.7], dq: [0.4, 0.3, 0.5, 0.6, 0.9, 0.8], fullRent: 168700,
    noi: [1710000, 1660000], opex: [2.1, 3.4], dscr: [1.88, 1.81], ins: [102000, 114000],
    loan: { lender: 'Harborview Life (fictional)', balance: 11800000, maturity: '2027-11-30', from: '2017-11-30' } },
  { id: 'P03', name: 'Fable Commons', market: 'Glass Harbor', type: 'Multifamily', units: 212, mondayUnits: 214, unitWord: 'units', am: 'Morgan Fictus', pm: 'Taylor Notreal',
    occ: [94.8, 93.4, 92.0, 86.9, 85.8, 84.4], dq: [3.1, 3.6, 4.4, 5.2, 5.9, 6.4], fullRent: 318000,
    // The August rent roll first reported 91.2% (8 down units counted twice); corrected 18 Sep.
    firstReport: { month: 3, occ: 91.2, known: '2026-09-04', correctedKnown: '2026-09-18' },
    noi: [2880000, 2710000], opex: [4.0, 6.2], dscr: [1.34, 1.24], ins: [198000, 231000],
    loan: { lender: 'Riverbend Mutual (fictional)', balance: 26500000, maturity: '2028-02-29', from: '2021-02-28' } },
  { id: 'P04', name: 'Mirage Works', market: 'Cedar Mesa', type: 'Office', units: 18, unitWord: 'suites', sqft: 96000, am: 'Avery Placeholder', pm: 'Drew Synthwell',
    occ: [88.0, 88.0, 82.5, 82.5, 79.1, 76.4], dq: [2.2, 2.0, 2.8, 3.4, 3.1, 3.9], fullRent: 232000,
    noi: [1420000, 1310000], opex: [9.4, 12.8], dscr: [1.12, 1.06], ins: [121000, 139000],
    // Extended by lender letter DOC-101 (signed 12 Sep, received 15 Sep). Monday still shows the old date.
    loan: { lender: 'First Harbor Bank (fictional)', balance: 14200000, maturity: '2026-12-31', from: '2019-12-31',
      extension: { maturity: '2027-06-30', valid: '2026-09-12', known: '2026-09-15' } } },
  { id: 'P05', name: 'Parable Terrace', market: 'Riverford', type: 'Multifamily', units: 96, unitWord: 'units', am: 'Casey Demo', pm: 'Sam Exemplar',
    occ: [96.9, 97.9, 96.9, 97.9, 96.9, 97.9], dq: [1.2, 1.1, 1.3, 1.0, 1.2, 1.1], fullRent: 153600,
    noi: [1580000, 1610000], opex: [-0.6, 0.4], dscr: [1.71, 1.74], ins: [96000, 108000],
    loan: { lender: 'Riverbend Mutual (fictional)', balance: 13100000, maturity: '2030-08-31', from: '2023-08-31' } },
  { id: 'P06', name: 'Sprocket Exchange', market: 'Northvale', type: 'Retail', units: 22, unitWord: 'suites', sqft: 118000, am: 'Jordan Sample', pm: 'Taylor Notreal',
    occ: [90.9, 90.9, 90.9, 90.9, 95.5, 95.5], dq: [1.9, 2.3, 2.0, 1.8, 1.6, 1.7], fullRent: 196000,
    noi: [1940000, 1980000], opex: [1.1, 0.9], dscr: [1.45, 1.49], ins: [134000, 149000],
    loan: { lender: 'Harborview Life (fictional)', balance: 15600000, maturity: '2029-06-30', from: '2019-06-30' } },
  { id: 'P07', name: 'Nimbus Row', market: 'Port Ember', type: 'Multifamily', units: 176, unitWord: 'units', am: 'Morgan Fictus', pm: 'Jamie Proxy',
    occ: [95.5, 95.5, 94.9, 94.3, 93.8, 93.2], dq: [2.1, 2.2, 2.3, 2.4, 2.3, 2.4], fullRent: 290400,
    noi: [2620000, 2440000], opex: [8.7, 14.1], dscr: [1.41, 1.31], ins: [150000, 212000],
    loan: { lender: 'Riverbend Mutual (fictional)', balance: 24900000, maturity: '2029-03-31', from: '2022-03-31' } },
  { id: 'P08', name: 'Tinsel Point', market: 'Glass Harbor', type: 'Retail', units: 14, unitWord: 'suites', sqft: 64000, am: 'Casey Demo', pm: 'Taylor Notreal',
    occ: [85.7, 85.7, 85.7, 78.6, 78.6, 78.6], dq: [3.2, 3.5, 3.9, 4.4, 4.6, 4.8], fullRent: 98000,
    noi: [860000, 790000], opex: [2.4, 3.0], dscr: [1.22, 1.15], ins: [61000, 70000],
    loan: { lender: 'First Harbor Bank (fictional)', balance: 7400000, maturity: '2027-10-31', from: '2020-10-31' } },
  { id: 'P09', name: 'Willow Yards', market: 'Cedar Mesa', type: 'Industrial', units: 9, unitWord: 'suites', sqft: 210000, am: 'Riley Mockwell', pm: 'Drew Synthwell',
    occ: [100, 100, 100, 100, 100, 100], dq: [0.2, 0.2, 0.3, 0.2, 0.1, 0.2], fullRent: 162000,
    noi: [1660000, 1690000], opex: [-2.3, -1.8], dscr: [2.05, 2.09], ins: [88000, 99000],
    loan: { lender: 'Harborview Life (fictional)', balance: 9900000, maturity: '2031-09-30', from: '2021-09-30' } },
  { id: 'P10', name: 'Ember Terrace', market: 'Riverford', type: 'Multifamily', units: 64, unitWord: 'units', am: 'Riley Mockwell', pm: 'Jamie Proxy',
    occ: [93.8, 93.8, 95.3, 95.3, 96.9, 96.9], dq: [1.5, 1.6, 1.4, 1.3, 1.2, 1.2], fullRent: 99200,
    // Q3 financials not posted yet: the Q2 figures go stale under the 120-day freshness rule.
    noi: [940000, null], opex: [1.6, null], dscr: [1.52, null], ins: [52000, 59000],
    loan: { lender: 'Riverbend Mutual (fictional)', balance: 8200000, maturity: '2030-01-31', from: '2020-01-31' } },
];

export const PROPERTIES = SPEC.map(({ id, name, market, type, units, unitWord, sqft, am, pm }) => ({
  id, name, market, type, units, unitWord, ...(sqft ? { sqft } : {}), assetManager: am, propertyManager: pm,
}));

// ---------------------------------------------------------------------------------------------
// Evidence: system exports and documents. Assertions inherit their evidence's labels.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export const EVIDENCE = {};
SNAPSHOTS.forEach((d, i) => {
  EVIDENCE[`EV-RR-${d.slice(0, 7)}`] = { title: `Yardi rent roll export, ${monthName(d)}`, source: 'yardi', known_at: SNAPSHOT_KNOWN[i], labels: ['leasing'] };
});
EVIDENCE['EV-RR-2026-08-R'] = { title: 'Yardi rent roll re-export (corrected), 31 Aug 2026', source: 'yardi', known_at: '2026-09-18', labels: ['leasing'] };
for (const { q, known } of QUARTERS) EVIDENCE[`EV-GL-2026-${q}`] = { title: `Yardi quarterly financials, ${q} 2026`, source: 'yardi', known_at: known, labels: ['financial'] };
Object.assign(EVIDENCE, {
  'EV-LOANS-MAY': { title: 'Yardi loan register, 1 May 2026', source: 'yardi', known_at: '2026-05-01', labels: ['debt'] },
  'EV-LOANS': { title: 'Yardi loan register, 2 Nov 2026', source: 'yardi', known_at: '2026-11-02', labels: ['debt'] },
  'EV-MON-DEBT': { title: 'Monday "Debt tracker" board', source: 'monday', known_at: '2026-06-01', labels: ['internal'] },
  'EV-MON-PROPS': { title: 'Monday "Property list" board', source: 'monday', known_at: '2026-05-04', labels: ['internal'] },
  'EV-PROPS': { title: 'Yardi property register', source: 'yardi', known_at: '2026-05-01', labels: ['internal'] },
  'EV-LEASES': { title: 'Yardi commercial lease register', source: 'yardi', known_at: '2026-05-01', labels: ['leasing'] },
  'EV-INS-2026': { title: 'Insurance schedule, 2026 policy year', source: 'insurance_schedule', known_at: '2026-01-08', labels: ['financial'] },
  'EV-WO': { title: 'Work order log (Yardi maintenance)', source: 'yardi', known_at: NOW, labels: ['operations'] },
});

/** Documents: searchable passages. Labels decide who may find them; hidden ones are counted, never named. */
export const DOCUMENTS = [
  { id: 'DOC-101', title: 'Loan extension letter, Mirage Works (First Harbor Bank)', property: 'P04', date: '2026-09-12', known_at: '2026-09-15', labels: ['debt'], kind: 'Lender letter',
    passages: [
      'The maturity date of the loan secured by Mirage Works is extended from December 31, 2026 to June 30, 2027.',
      'The extension is conditioned on a principal paydown of $1,500,000 on or before March 31, 2027.',
      'The debt service coverage ratio covenant of 1.20x remains in force and is tested quarterly; a breach not cured within 30 days is an event of default.',
    ] },
  { id: 'DOC-102', title: '2027 property insurance renewal summary (broker)', property: null, date: '2026-10-28', known_at: '2026-10-28', labels: ['financial'], kind: 'Insurance renewal',
    passages: [
      'The total program premium renews at $1,347,000 for 2027, up 17% from $1,150,000, effective January 1, 2027.',
      'Nimbus Row premium increases 41% to $212,000 after two water-intrusion claims in 2026.',
      'The carrier requires the Nimbus Row roof replacement to be completed by June 30, 2027; otherwise a $250,000 water-damage deductible applies.',
    ] },
  { id: 'DOC-103', title: 'Board meeting notes, Q3 2026', property: null, date: '2026-10-22', known_at: '2026-10-23', labels: ['board'], kind: 'Board notes',
    passages: [
      'Nimbus Row: the board approved a full roof replacement, budget $640,000, starting March 2027, to meet the insurer deadline.',
      'Mirage Works: management to fund the $1.5M lender paydown from the Quill Yards refinancing proceeds; Avery Placeholder to report monthly.',
      'Quill Yards: proceed with the early refinancing; target close February 2027.',
      'Tinsel Point: engage a broker to market the asset for sale in Q1 2027.',
      'Fable Commons: approve a 60-day collections push and pause renewal rent increases until occupancy recovers above 90%.',
    ] },
  { id: 'DOC-104', title: 'Greenleaf Grocers lease amendment No. 2, Sprocket Exchange', property: 'P06', date: '2026-10-14', known_at: '2026-10-14', labels: ['asset_management'], kind: 'Executed lease amendment',
    passages: [
      'The term of the Greenleaf Grocers lease is extended through January 31, 2031.',
      'Base rent becomes $61,200 per month from February 1, 2027 and increases 3% annually.',
      'Landlord provides a $180,000 tenant improvement allowance.',
    ] },
  { id: 'DOC-105', title: 'Rent roll correction memo, Fable Commons (August 2026)', property: 'P03', date: '2026-09-18', known_at: '2026-09-18', labels: ['internal'], kind: 'Memo',
    passages: [
      'The August rent roll counted 8 down units as occupied twice. Corrected August occupancy is 86.9%, not 91.2%.',
      'The re-exported rent roll replaces the original; the original stays on file for audit.',
    ] },
  { id: 'DOC-106', title: 'Leasing concessions guide, Q4 2026', property: null, date: '2026-10-01', known_at: '2026-10-01', labels: ['leasing'], kind: 'Policy',
    passages: [
      'On a 12-month lease, offer at most one month free, spread across the term.',
      'Fable Commons and Nimbus Row: up to six weeks free on 13-month leases, with asset manager approval.',
      'No concessions on renewals without a written retention review.',
    ] },
  { id: 'DOC-107', title: 'Roof inspection report, Nimbus Row', property: 'P07', date: '2026-08-19', known_at: '2026-08-21', labels: ['operations'], kind: 'Inspection report',
    passages: [
      'Membrane failure across buildings B and C; patching is no longer effective.',
      'Recommend full roof replacement within 12 months. Interim patches cost about $4,000 per event.',
    ] },
  { id: 'DOC-108', title: 'Non-renewal notice, Kestrel Software (Mirage Works Suite 400)', property: 'P04', date: '2026-10-03', known_at: '2026-10-06', labels: ['leasing'], kind: 'Tenant notice',
    passages: [
      'Kestrel Software will not renew its lease of Suite 400 (18,500 sq ft), which expires December 31, 2026.',
    ] },
];
for (const d of DOCUMENTS) EVIDENCE[d.id] = { title: d.title, source: 'document', known_at: d.known_at, labels: d.labels };

// ---------------------------------------------------------------------------------------------
export const LEASES = [
  { id: 'L-0201', property: 'P02', tenant: 'Brightpath Logistics', suite: 'A', sqft: 42000, rent: 29400, expiry: '2027-03-31' },
  { id: 'L-0202', property: 'P02', tenant: 'Coldline Foods', suite: 'B', sqft: 28000, rent: 21000, expiry: '2028-08-31' },
  { id: 'L-0203', property: 'P02', tenant: 'Arcwell Supply', suite: 'D', sqft: 16000, rent: 12800, expiry: '2026-12-31' },
  { id: 'L-0401', property: 'P04', tenant: 'Harlow & Finch Advisory', suite: '200', sqft: 14200, rent: 32100, expiry: '2027-02-28' },
  { id: 'L-0402', property: 'P04', tenant: 'Northvale Dental Group', suite: '110', sqft: 6800, rent: 15600, expiry: '2027-05-31' },
  { id: 'L-0403', property: 'P04', tenant: 'Kestrel Software', suite: '400', sqft: 18500, rent: 40700, expiry: '2026-12-31' },
  // Yardi still shows the original 2027 expiry; the executed amendment (asset management only) extends it.
  { id: 'L-0601', property: 'P06', tenant: 'Greenleaf Grocers (anchor)', suite: '100', sqft: 38000, rent: 57000, expiry: '2027-01-31',
    amendment: { expiry: '2031-01-31', rent: 61200, rentFrom: '2027-02-01', valid: '2026-10-14', known: '2026-10-14', evidence: 'DOC-104' } },
  { id: 'L-0602', property: 'P06', tenant: 'Pinecrest Pharmacy', suite: '140', sqft: 9500, rent: 19000, expiry: '2028-06-30' },
  { id: 'L-0603', property: 'P06', tenant: 'Copperline Fitness', suite: '210', sqft: 12000, rent: 16800, expiry: '2027-04-30' },
  { id: 'L-0801', property: 'P08', tenant: 'Marlow Home Goods', suite: '1', sqft: 24000, rent: 31200, expiry: '2027-01-31' },
  { id: 'L-0802', property: 'P08', tenant: 'Sunday Table Cafe', suite: '6', sqft: 3200, rent: 7400, expiry: '2026-12-31' },
  { id: 'L-0901', property: 'P09', tenant: 'Ridgeway Parts', suite: '1', sqft: 60000, rent: 46500, expiry: '2029-09-30' },
];

// opened/closed are both the valid and the known time of each change (the log is entered same day).
export const WORK_ORDERS = [
  { id: 'WO-1101', property: 'P01', opened: '2026-11-18', closed: null, priority: 'normal', summary: 'Laundry room dryer not heating' },
  { id: 'WO-1042', property: 'P01', opened: '2026-08-02', closed: '2026-08-06', priority: 'normal', summary: 'Gate keypad replaced' },
  { id: 'WO-1102', property: 'P02', opened: '2026-11-09', closed: null, priority: 'high', summary: 'Dock door 4 off track' },
  { id: 'WO-1060', property: 'P03', opened: '2026-09-03', closed: null, priority: 'normal', summary: 'Unit 214 turnover: flooring and paint' },
  { id: 'WO-1061', property: 'P03', opened: '2026-09-03', closed: null, priority: 'normal', summary: 'Unit 118 turnover: appliances' },
  { id: 'WO-1075', property: 'P03', opened: '2026-09-29', closed: null, priority: 'high', summary: 'Building C hallway lighting out' },
  { id: 'WO-1088', property: 'P03', opened: '2026-10-21', closed: null, priority: 'normal', summary: 'Unit 305 turnover: drywall repair' },
  { id: 'WO-1096', property: 'P03', opened: '2026-11-07', closed: null, priority: 'high', summary: 'Pool fence latch broken' },
  { id: 'WO-1104', property: 'P03', opened: '2026-11-20', closed: null, priority: 'normal', summary: 'Unit 122 turnover: cabinets' },
  { id: 'WO-1031', property: 'P03', opened: '2026-07-12', closed: '2026-07-30', priority: 'normal', summary: 'Parking lot restriping' },
  { id: 'WO-1052', property: 'P04', opened: '2026-08-24', closed: null, priority: 'high', summary: 'Rooftop HVAC unit 2 compressor failure' },
  { id: 'WO-1070', property: 'P04', opened: '2026-09-22', closed: null, priority: 'normal', summary: 'Lobby elevator inspection follow-up' },
  { id: 'WO-1093', property: 'P04', opened: '2026-11-03', closed: null, priority: 'normal', summary: 'Suite 300 ceiling tiles water-stained' },
  { id: 'WO-1105', property: 'P04', opened: '2026-11-24', closed: null, priority: 'urgent', summary: 'Boiler lockout, floors 3 and 4' },
  { id: 'WO-1081', property: 'P06', opened: '2026-10-11', closed: null, priority: 'normal', summary: 'Parking lot light pole down' },
  { id: 'WO-1099', property: 'P06', opened: '2026-11-14', closed: null, priority: 'normal', summary: 'Sidewalk trip hazard at suite 140' },
  { id: 'WO-1038', property: 'P07', opened: '2026-07-28', closed: null, priority: 'urgent', summary: 'Roof leak, building B, unit 3C' },
  { id: 'WO-1047', property: 'P07', opened: '2026-08-14', closed: null, priority: 'urgent', summary: 'Roof leak, building C stairwell' },
  { id: 'WO-1054', property: 'P07', opened: '2026-08-29', closed: null, priority: 'high', summary: 'Ceiling repair after leak, unit 3C' },
  { id: 'WO-1066', property: 'P07', opened: '2026-09-15', closed: null, priority: 'high', summary: 'Mold remediation, building B closet' },
  { id: 'WO-1072', property: 'P07', opened: '2026-09-26', closed: null, priority: 'normal', summary: 'Gutter replacement, building C' },
  { id: 'WO-1083', property: 'P07', opened: '2026-10-14', closed: null, priority: 'urgent', summary: 'Roof leak, building C, unit 4A' },
  { id: 'WO-1090', property: 'P07', opened: '2026-10-30', closed: null, priority: 'normal', summary: 'Unit 2F turnover: flooring' },
  { id: 'WO-1097', property: 'P07', opened: '2026-11-12', closed: null, priority: 'high', summary: 'Water heater replacement, building A' },
  { id: 'WO-1103', property: 'P07', opened: '2026-11-19', closed: null, priority: 'normal', summary: 'Entry door closer, building B' },
  { id: 'WO-1025', property: 'P07', opened: '2026-06-30', closed: '2026-07-09', priority: 'high', summary: 'Roof patch, building B' },
  { id: 'WO-1086', property: 'P08', opened: '2026-10-25', closed: null, priority: 'normal', summary: 'Vacant suite 4 lock change' },
  { id: 'WO-1100', property: 'P10', opened: '2026-11-16', closed: null, priority: 'normal', summary: 'Playground mulch refresh' },
];

// ---------------------------------------------------------------------------------------------
// Assertions (typed, immutable). Built from the spec above.
const fid = (entity, code, d) => `F-${entity}-${code}-${d.slice(2, 4)}${d.slice(5, 7)}`;
const assertions = [];
const add = (a) => {
  const ev = EVIDENCE[a.evidence];
  if (!ev) throw new Error(`unknown evidence ${a.evidence}`);
  assertions.push({ valid_to: null, ...a, source: a.source || ev.source, labels: ev.labels });
};
const round = (n) => Math.round(n);

for (const p of SPEC) {
  add({ id: `F-${p.id}-UNITS-Y`, entity: p.id, predicate: 'units', value: p.units, valid_from: '2015-01-01', known_at: '2026-05-01', evidence: 'EV-PROPS' });
  add({ id: `F-${p.id}-UNITS-M`, entity: p.id, predicate: 'units', value: p.mondayUnits || p.units, valid_from: '2015-01-01', known_at: '2026-05-04', evidence: 'EV-MON-PROPS' });
  SNAPSHOTS.forEach((d, i) => {
    const ev = `EV-RR-${d.slice(0, 7)}`;
    const known = SNAPSHOT_KNOWN[i];
    const fr = p.firstReport && p.firstReport.month === i ? p.firstReport : null;
    if (fr) {
      add({ id: fid(p.id, 'OCC', d), entity: p.id, predicate: 'occupancy', value: fr.occ, valid_from: d, known_at: fr.known, evidence: ev });
      add({ id: `${fid(p.id, 'OCC', d)}R`, entity: p.id, predicate: 'occupancy', value: p.occ[i], valid_from: d, known_at: fr.correctedKnown, evidence: 'EV-RR-2026-08-R', corrects: fid(p.id, 'OCC', d), explained_by: 'DOC-105' });
    } else {
      add({ id: fid(p.id, 'OCC', d), entity: p.id, predicate: 'occupancy', value: p.occ[i], valid_from: d, known_at: known, evidence: ev });
    }
    add({ id: fid(p.id, 'DQ', d), entity: p.id, predicate: 'delinquency', value: p.dq[i], valid_from: d, known_at: known, evidence: ev });
    add({ id: fid(p.id, 'RENT', d), entity: p.id, predicate: 'in_place_rent', value: round((p.fullRent * p.occ[i]) / 100), valid_from: d, known_at: known, evidence: ev });
  });
  QUARTERS.forEach(({ q, valid, known }, i) => {
    const ev = `EV-GL-2026-${q}`;
    if (p.noi[i] != null) add({ id: fid(p.id, 'NOI', valid), entity: p.id, predicate: 'noi_t12', value: p.noi[i], valid_from: valid, known_at: known, evidence: ev });
    if (p.opex[i] != null) add({ id: fid(p.id, 'OPEX', valid), entity: p.id, predicate: 'opex_vs_budget', value: p.opex[i], valid_from: valid, known_at: known, evidence: ev });
    if (p.dscr[i] != null) add({ id: fid(p.id, 'DSCR', valid), entity: p.id, predicate: 'dscr', value: p.dscr[i], valid_from: valid, known_at: known, evidence: ev });
  });
  add({ id: `F-${p.id}-INS-26`, entity: p.id, predicate: 'insurance_premium', value: p.ins[0], valid_from: '2026-01-01', valid_to: '2027-01-01', known_at: '2026-01-08', evidence: 'EV-INS-2026' });
  add({ id: `F-${p.id}-INS-27`, entity: p.id, predicate: 'insurance_premium', value: p.ins[1], valid_from: '2027-01-01', known_at: '2026-10-28', evidence: 'DOC-102', source: 'broker_document' });
  const l = p.loan;
  add({ id: `F-${p.id}-BAL-Y`, entity: p.id, predicate: 'loan_balance', value: l.balance, valid_from: '2026-10-31', known_at: '2026-11-02', evidence: 'EV-LOANS', lender: l.lender });
  add({ id: `F-${p.id}-BAL-M`, entity: p.id, predicate: 'loan_balance', value: l.balance, valid_from: '2026-05-31', known_at: '2026-06-01', evidence: 'EV-MON-DEBT', lender: l.lender });
  add({ id: `F-${p.id}-MAT-Y`, entity: p.id, predicate: 'loan_maturity', value: l.maturity, valid_from: l.from, known_at: '2026-05-01', evidence: 'EV-LOANS-MAY', lender: l.lender });
  add({ id: `F-${p.id}-MAT-M`, entity: p.id, predicate: 'loan_maturity', value: l.maturity, valid_from: l.from, known_at: '2026-06-01', evidence: 'EV-MON-DEBT', lender: l.lender });
  if (l.extension) {
    const x = l.extension;
    add({ id: `F-${p.id}-MAT-X`, entity: p.id, predicate: 'loan_maturity', value: x.maturity, valid_from: x.valid, known_at: x.known, evidence: 'DOC-101', source: 'lender_document', lender: l.lender });
    // Yardi's register picked up the extension on its 2 Nov refresh; Monday never did.
    add({ id: `F-${p.id}-MAT-Y2`, entity: p.id, predicate: 'loan_maturity', value: x.maturity, valid_from: x.valid, known_at: '2026-11-02', evidence: 'EV-LOANS', lender: l.lender });
  }
}

for (const l of LEASES) {
  add({ id: `F-${l.id}-EXP-Y`, entity: l.id, predicate: 'lease_expiry', value: l.expiry, valid_from: '2024-01-01', known_at: '2026-05-01', evidence: 'EV-LEASES' });
  add({ id: `F-${l.id}-RENT-Y`, entity: l.id, predicate: 'lease_rent', value: l.rent, valid_from: '2024-01-01', known_at: '2026-05-01', evidence: 'EV-LEASES' });
  if (l.amendment) {
    const a = l.amendment;
    add({ id: `F-${l.id}-EXP-A`, entity: l.id, predicate: 'lease_expiry', value: a.expiry, valid_from: a.valid, known_at: a.known, evidence: a.evidence, source: 'executed_amendment' });
    add({ id: `F-${l.id}-RENT-A`, entity: l.id, predicate: 'lease_rent', value: a.rent, valid_from: a.rentFrom, known_at: a.known, evidence: a.evidence, source: 'executed_amendment' });
  }
}

export const ASSERTIONS = assertions;
