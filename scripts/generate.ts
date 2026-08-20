/**
 * Deterministic synthetic dataset for the Neev graph.
 *
 * Everything is generated from a fixed seed, so `npm run seed` produces the
 * same graph on every machine and the screenshots in the README always match
 * what a reviewer sees.
 */
import {
  BUILDER_PREFIXES,
  BUILDER_SUFFIXES,
  CITIES,
  CONTRACTOR_NAMES,
  CONTRACTOR_SCOPES,
  FIRST_NAMES,
  LAST_NAMES,
  LITIGATION_TYPES,
  PROJECT_WORDS,
} from './reference-data';

const SEED = 20260820;
const QUARTERS = ['2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3'];
const CURRENT_YEAR = 2026;

/* --------------------------- deterministic RNG --------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(SEED);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
const chance = (p: number) => rnd() < p;
const jitter = (value: number, pct: number) => value * (1 + (rnd() * 2 - 1) * pct);

/* ------------------------------- row types ------------------------------- */

export type Row = Record<string, string | number | boolean | null>;

export type Dataset = {
  cities: Row[];
  localities: Row[];
  adjacencies: Row[];
  persons: Row[];
  builders: Row[];
  directorships: Row[];
  jvs: Row[];
  subsidiaries: Row[];
  projects: Row[];
  developments: Row[];
  contractors: Row[];
  contracts: Row[];
  cases: Row[];
  actions: Row[];
  configs: Row[];
  prices: Row[];
};

type Archetype = 'bluechip' | 'solid' | 'mixed' | 'troubled' | 'shell';

const ARCHETYPE_PLAN: { type: Archetype; count: number }[] = [
  { type: 'bluechip', count: 7 },
  { type: 'solid', count: 12 },
  { type: 'mixed', count: 13 },
  { type: 'troubled', count: 8 },
  { type: 'shell', count: 4 },
];

const PROFILE: Record<
  Archetype,
  { projects: [number, number]; stalled: number; delay: [number, number]; premium: [number, number] }
> = {
  bluechip: { projects: [16, 24], stalled: 0.01, delay: [0, 4], premium: [1.1, 1.26] },
  solid: { projects: [10, 16], stalled: 0.04, delay: [1, 9], premium: [1.0, 1.11] },
  mixed: { projects: [7, 12], stalled: 0.11, delay: [4, 20], premium: [0.93, 1.03] },
  troubled: { projects: [5, 10], stalled: 0.38, delay: [10, 40], premium: [0.8, 0.95] },
  shell: { projects: [1, 2], stalled: 0.15, delay: [0, 6], premium: [0.88, 1.0] },
};

type Segment = 'affordable' | 'mid' | 'premium' | 'luxury';

const SEGMENT_FACTOR: Record<Segment, number> = {
  affordable: 0.82,
  mid: 1.0,
  premium: 1.22,
  luxury: 1.55,
};

const SEGMENT_CONFIGS: Record<Segment, { bhk: number; area: number }[]> = {
  affordable: [
    { bhk: 1, area: 430 },
    { bhk: 2, area: 660 },
  ],
  mid: [
    { bhk: 2, area: 740 },
    { bhk: 3, area: 1080 },
  ],
  premium: [
    { bhk: 3, area: 1290 },
    { bhk: 4, area: 1780 },
  ],
  luxury: [
    { bhk: 3, area: 1650 },
    { bhk: 4, area: 2650 },
  ],
};

const STATE_CODES: Record<string, string> = {
  Karnataka: 'KA',
  Maharashtra: 'MH',
  Haryana: 'HR',
  Telangana: 'TG',
  'Tamil Nadu': 'TN',
  Gujarat: 'GJ',
  'West Bengal': 'WB',
};

/* ------------------------------ generation ------------------------------- */

export function generateDataset(): Dataset {
  const cities: Row[] = [];
  const localities: Row[] = [];
  const adjacencies: Row[] = [];

  type LocalityRef = {
    id: string;
    name: string;
    city: string;
    state: string;
    rera: string;
    base_psf: number;
    yoy: number;
  };
  const localityRefs: LocalityRef[] = [];
  const byCity = new Map<string, LocalityRef[]>();

  for (const city of CITIES) {
    const cityId = slug(city.name);
    cities.push({ id: cityId, name: city.name, state: city.state, tier: city.tier, rera: city.rera });

    const zones = new Map<string, string[]>();
    for (const loc of city.localities) {
      const id = `${cityId}-${slug(loc.name)}`;
      localities.push({
        id,
        name: loc.name,
        micromarket: `${loc.zone} ${city.name}`,
        base_psf: loc.base_psf,
        yoy_growth: loc.yoy_growth,
        city_id: cityId,
      });
      const ref: LocalityRef = {
        id,
        name: loc.name,
        city: city.name,
        state: city.state,
        rera: city.rera,
        base_psf: loc.base_psf,
        yoy: loc.yoy_growth,
      };
      localityRefs.push(ref);
      if (!byCity.has(city.name)) byCity.set(city.name, []);
      byCity.get(city.name)!.push(ref);
      if (!zones.has(loc.zone)) zones.set(loc.zone, []);
      zones.get(loc.zone)!.push(id);
    }

    // Localities in the same micromarket are treated as adjacent; zones are then
    // chained together so each city forms one connected sub-graph.
    const zoneIds = [...zones.values()];
    for (const group of zoneIds) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          adjacencies.push({ from: group[i], to: group[j] });
        }
      }
    }
    for (let i = 0; i < zoneIds.length - 1; i++) {
      adjacencies.push({ from: zoneIds[i][0], to: zoneIds[i + 1][0] });
    }
  }

  /* ------------------------------- people -------------------------------- */

  const persons: Row[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 130; i++) {
    let name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    let guard = 0;
    while (usedNames.has(name) && guard++ < 50) name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    usedNames.add(name);
    persons.push({ id: `per-${pad(i + 1)}`, name, din: `0${int(1000000, 9999999)}` });
  }

  /* ------------------------------ builders ------------------------------- */

  const builders: Row[] = [];
  const directorships: Row[] = [];
  const jvs: Row[] = [];
  const subsidiaries: Row[] = [];

  type BuilderRef = {
    id: string;
    name: string;
    archetype: Archetype;
    premium: number;
    cities: string[];
    founded: number;
  };
  const builderRefs: BuilderRef[] = [];

  const nameCombos = shuffle(
    BUILDER_PREFIXES.flatMap((p) => BUILDER_SUFFIXES.map((s) => `${p} ${s}`)),
  );
  let comboIdx = 0;
  const cityNames = CITIES.map((c) => c.name);

  const archetypes: Archetype[] = ARCHETYPE_PLAN.flatMap(({ type, count }) =>
    Array.from({ length: count }, () => type),
  );

  archetypes.forEach((archetype, i) => {
    const name = nameCombos[comboIdx++];
    const id = `bld-${pad(i + 1)}`;
    const founded =
      archetype === 'shell' ? int(2019, 2023) : archetype === 'bluechip' ? int(1985, 2002) : int(1996, 2014);
    const hq = pick(cityNames);
    const reach = archetype === 'bluechip' ? int(3, 5) : archetype === 'shell' ? 1 : int(1, 3);
    const operating = unique([hq, ...Array.from({ length: reach }, () => pick(cityNames))]).slice(0, reach);

    builders.push({
      id,
      name,
      hq_city: hq,
      founded_year: founded,
      status: 'active',
      listed: archetype === 'bluechip' && chance(0.6),
      cin: `U45200${STATE_CODES[CITIES.find((c) => c.name === hq)!.state]}${founded}PTC${int(100000, 999999)}`,
    });

    builderRefs.push({
      id,
      name,
      archetype,
      premium: PROFILE[archetype].premium[0] +
        rnd() * (PROFILE[archetype].premium[1] - PROFILE[archetype].premium[0]),
      cities: operating,
      founded,
    });
  });

  // Two of the troubled builders end up insolvent — they anchor the lineage demo.
  const troubled = builderRefs.filter((b) => b.archetype === 'troubled');
  const insolvent = troubled.slice(0, 2);
  for (const b of insolvent) {
    const row = builders.find((r) => r.id === b.id)!;
    row.status = 'insolvent';
  }

  /* --------------------------- board memberships -------------------------- */

  const boardOf = new Map<string, string[]>();
  const seatsOf = new Map<string, string[]>();
  let personCursor = 0;

  for (const b of builderRefs) {
    const size = b.archetype === 'shell' ? 2 : int(3, 4);
    const board: string[] = [];
    while (board.length < size) {
      // 30% of seats are filled by someone who already sits on another board.
      const reuse = chance(0.3) && personCursor > 6;
      const person = reuse
        ? (persons[int(0, Math.min(personCursor, persons.length) - 1)].id as string)
        : (persons[personCursor++ % persons.length].id as string);
      if (board.includes(person)) continue;
      board.push(person);
      directorships.push({
        person_id: person,
        builder_id: b.id,
        from_year: Math.max(b.founded, int(b.founded, CURRENT_YEAR - 1)),
        role: board.length === 1 ? 'Managing Director' : 'Director',
      });
      seatsOf.set(person, [...(seatsOf.get(person) ?? []), b.id]);
    }
    boardOf.set(b.id, board);
  }

  // Every shell company is deliberately wired to an insolvent builder through
  // two shared directors. This is the pattern the app is built to surface.
  const shells = builderRefs.filter((b) => b.archetype === 'shell');
  shells.forEach((shell, i) => {
    const parent = insolvent[i % insolvent.length];
    const parentBoard = boardOf.get(parent.id)!;
    for (const person of parentBoard.slice(0, 2)) {
      if (boardOf.get(shell.id)!.includes(person)) continue;
      directorships.push({
        person_id: person,
        builder_id: shell.id,
        from_year: int(2021, 2024),
        role: 'Director',
      });
      boardOf.set(shell.id, [...boardOf.get(shell.id)!, person]);
    }
  });

  // Joint ventures and holding structures.
  const healthy = builderRefs.filter((b) => b.archetype !== 'shell');
  for (let i = 0; i < 10; i++) {
    const a = pick(healthy);
    const z = pick(healthy);
    if (a.id === z.id) continue;
    if (jvs.some((j) => (j.from === a.id && j.to === z.id) || (j.from === z.id && j.to === a.id))) continue;
    jvs.push({ from: a.id, to: z.id, since: int(2012, 2025) });
  }
  for (let i = 0; i < 6; i++) {
    const child = pick(builderRefs);
    const parent = pick(builderRefs.filter((b) => b.archetype === 'bluechip' || b.archetype === 'solid'));
    if (child.id === parent.id) continue;
    if (subsidiaries.some((s) => s.from === child.id)) continue;
    subsidiaries.push({ from: child.id, to: parent.id, stake_pct: int(51, 100) });
  }

  /* ------------------------------- projects ------------------------------- */

  const projects: Row[] = [];
  const developments: Row[] = [];
  const configs: Row[] = [];
  const prices: Row[] = [];
  const cases: Row[] = [];
  const actions: Row[] = [];

  type ProjectRef = { id: string; status: string; builder: BuilderRef; delay: number };
  const projectRefs: ProjectRef[] = [];

  const usedProjectNames = new Set<string>();
  let projectSeq = 0;
  let caseSeq = 0;
  let actionSeq = 0;

  for (const b of builderRefs) {
    const profile = PROFILE[b.archetype];
    const count = int(profile.projects[0], profile.projects[1]);
    const pool = b.cities.flatMap((c) => byCity.get(c) ?? []);
    if (pool.length === 0) continue;

    for (let i = 0; i < count; i++) {
      const locality = pick(pool);
      const launch = int(Math.max(b.founded + 1, 2009), 2025);
      const buildYears = int(3, 5);
      const promised = launch + buildYears;

      let status: string;
      let delay = 0;
      let possession: number | null = null;

      if (chance(profile.stalled) && promised <= CURRENT_YEAR + 1) {
        status = chance(0.2) ? 'cancelled' : 'stalled';
        delay = status === 'cancelled' ? 0 : Math.max(6, (CURRENT_YEAR - promised) * 12 + int(0, 11));
      } else if (promised <= CURRENT_YEAR) {
        status = 'delivered';
        delay = int(profile.delay[0], profile.delay[1]);
        possession = promised + Math.floor(delay / 12);
      } else {
        status = 'under_construction';
        delay = chance(0.4) ? int(0, Math.min(profile.delay[1], 18)) : 0;
      }

      let name = `${b.name.split(' ')[0]} ${pick(PROJECT_WORDS)}`;
      let guard = 0;
      while (usedProjectNames.has(name) && guard++ < 40) {
        name = `${b.name.split(' ')[0]} ${pick(PROJECT_WORDS)}`;
      }
      if (usedProjectNames.has(name)) name = `${name} ${roman(++guard)}`;
      usedProjectNames.add(name);

      const segment = pickSegment(locality.base_psf, b.archetype);
      const id = `prj-${pad(++projectSeq, 4)}`;
      const stateCode = STATE_CODES[localityState(localityRefs, locality.id)] ?? 'KA';

      projects.push({
        id,
        name,
        launch_year: launch,
        promised_possession_year: promised,
        possession_year: possession,
        delay_months: delay,
        status,
        segment,
        units: int(80, 1400),
        rera_id: status === 'cancelled' && chance(0.5)
          ? null
          : `PRM/${stateCode}/RERA/${int(1000, 1999)}/${int(100, 999)}/PR/${launch}/${pad(projectSeq, 6)}`,
        locality_id: locality.id,
      });
      developments.push({ builder_id: b.id, project_id: id, role: 'primary', share: 100 });
      projectRefs.push({ id, status, builder: b, delay });

      // A minority of projects are joint developments.
      if (chance(0.06)) {
        const partner = pick(builderRefs.filter((x) => x.id !== b.id));
        developments.push({
          builder_id: partner.id,
          project_id: id,
          role: 'jv_partner',
          share: int(20, 49),
        });
        const known = jvs.some(
          (j) => (j.from === b.id && j.to === partner.id) || (j.from === partner.id && j.to === b.id),
        );
        if (!known && chance(0.5)) jvs.push({ from: b.id, to: partner.id, since: launch });
      }

      /* ------------------------- configurations ------------------------- */

      if (status !== 'cancelled') {
        const options = SEGMENT_CONFIGS[segment];
        for (const opt of options) {
          const cfgId = `${id}-${opt.bhk}bhk`;
          const area = Math.round(jitter(opt.area, 0.08) / 5) * 5;
          configs.push({ id: cfgId, project_id: id, bhk: opt.bhk, carpet_area_sqft: area });

          const stalledDiscount = status === 'stalled' ? 0.8 : 1;
          const current =
            locality.base_psf * SEGMENT_FACTOR[segment] * b.premium * stalledDiscount;

          QUARTERS.forEach((quarter, qi) => {
            const backdate = Math.pow(1 + locality.yoy / 100, (qi - (QUARTERS.length - 1)) / 4);
            prices.push({
              id: `${cfgId}-${quarter}`,
              config_id: cfgId,
              quarter,
              psf: Math.round(jitter(current * backdate, 0.035)),
              source: 'listing aggregate',
            });
          });
        }
      }

      /* ---------------------------- litigation -------------------------- */

      const litigationCount =
        status === 'stalled' || status === 'cancelled'
          ? int(1, 3)
          : delay > 18
            ? int(1, 2)
            : chance(0.08)
              ? 1
              : 0;

      for (let c = 0; c < litigationCount; c++) {
        const severe = status === 'stalled' || status === 'cancelled';
        const forum = severe
          ? pick(['NCLT', 'High Court', 'RERA', 'RERA'])
          : pick(['RERA', 'Consumer Forum', 'Consumer Forum']);
        cases.push({
          id: `lit-${pad(++caseSeq, 4)}`,
          case_no: `${forum === 'NCLT' ? 'CP(IB)' : 'CC'}/${int(100, 9999)}/${int(2018, 2026)}`,
          forum,
          year: int(Math.max(promised - 1, 2016), 2026),
          type: severe ? pick(['insolvency petition', 'refund with interest', 'delayed possession']) : pick(LITIGATION_TYPES),
          status: severe ? (chance(0.75) ? 'open' : 'disposed') : chance(0.4) ? 'open' : 'disposed',
          claim_amount_cr: Math.round(jitter(severe ? 60 : 8, 0.7) * 10) / 10,
          builder_id: b.id,
          project_id: id,
        });
      }

      /* -------------------------- RERA actions -------------------------- */

      if (status === 'stalled' || delay > 24 || (delay > 12 && chance(0.5))) {
        actions.push({
          id: `reg-${pad(++actionSeq, 4)}`,
          authority: locality.rera,
          year: int(2019, 2026),
          type: status === 'stalled' && chance(0.35) ? 'deregistration' : chance(0.7) ? 'penalty' : 'warning',
          amount_lakh: Math.round(jitter(status === 'stalled' ? 40 : 12, 0.6)),
          builder_id: b.id,
          project_id: id,
        });
      }
    }
  }

  /* ------------------------------ contractors ----------------------------- */

  const contractors: Row[] = CONTRACTOR_NAMES.map((name, i) => ({
    id: `con-${pad(i + 1)}`,
    name,
    specialisation: pick(CONTRACTOR_SCOPES),
  }));

  const contracts: Row[] = [];
  for (const p of projectRefs) {
    const n = int(1, 3);
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const c = pick(contractors);
      if (used.has(c.id as string)) continue;
      used.add(c.id as string);
      contracts.push({
        contractor_id: c.id,
        project_id: p.id,
        scope: pick(CONTRACTOR_SCOPES),
        year: int(2012, 2026),
      });
    }
  }

  return {
    cities,
    localities,
    adjacencies,
    persons,
    builders,
    directorships,
    jvs,
    subsidiaries,
    projects,
    developments,
    contractors,
    contracts,
    cases,
    actions,
    configs,
    prices,
  };
}

/* -------------------------------- helpers -------------------------------- */

function pickSegment(basePsf: number, archetype: Archetype): Segment {
  if (archetype === 'bluechip') {
    if (basePsf > 15000) return chance(0.5) ? 'luxury' : 'premium';
    return chance(0.55) ? 'premium' : 'mid';
  }
  if (basePsf < 7000) return chance(0.6) ? 'affordable' : 'mid';
  if (basePsf > 18000) return chance(0.4) ? 'luxury' : 'premium';
  return chance(0.65) ? 'mid' : chance(0.5) ? 'affordable' : 'premium';
}

function localityState(refs: { id: string; state: string }[], id: string): string {
  return refs.find((r) => r.id === id)?.state ?? 'Karnataka';
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function pad(n: number, width = 3) {
  return String(n).padStart(width, '0');
}

function roman(n: number) {
  return ['I', 'II', 'III', 'IV', 'V', 'VI'][n % 6];
}

function unique<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
