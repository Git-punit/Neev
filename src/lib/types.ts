export type ProjectStatus = 'delivered' | 'under_construction' | 'stalled' | 'cancelled';
export type Segment = 'affordable' | 'mid' | 'premium' | 'luxury';
export type BuilderStatus = 'active' | 'dormant' | 'insolvent';

export type SearchHit = {
  kind: 'builder' | 'project' | 'locality';
  id: string;
  name: string;
  context: string;
};

export type BuilderSummary = {
  id: string;
  name: string;
  hq_city: string;
  founded_year: number;
  status: BuilderStatus;
  listed: boolean;
  project_count: number;
  delivered_count: number;
  stalled_count: number;
  cities: string[];
};

export type TrustBreakdown = {
  id: string;
  name: string;
  hq_city: string;
  founded_year: number;
  status: BuilderStatus;
  listed: boolean;
  cin: string;
  total_projects: number;
  delivered_count: number;
  ongoing_count: number;
  stalled_count: number;
  on_time_count: number;
  avg_delay_months: number;
  open_cases: number;
  litigation_weight: number;
  regulatory_weight: number;
  penalty_lakh: number;
  network_exposure: number;
  network_flagged: string[];
  trust_score: number;
  band: TrustBand;
  deductions: Deduction[];
};

export type TrustBand = 'Strong' | 'Stable' | 'Watch' | 'High risk';

export type Deduction = {
  label: string;
  points: number;
  detail: string;
};

export type ProjectSummary = {
  id: string;
  name: string;
  status: ProjectStatus;
  segment: Segment;
  launch_year: number;
  promised_possession_year: number;
  possession_year: number | null;
  delay_months: number;
  units: number;
  rera_id: string | null;
  locality_id: string;
  locality_name: string;
  city_name: string;
  builder_id: string;
  builder_name: string;
  latest_psf: number | null;
};

export type LineageHit = {
  id: string;
  name: string;
  status: BuilderStatus;
  hops: number;
  via: string[];
  path_names: string[];
  project_count: number;
  stalled_count: number;
  open_cases: number;
  risk_flag: boolean;
};

export type ContagionHit = {
  contractor_id: string;
  contractor_name: string;
  project_id: string;
  project_name: string;
  project_status: ProjectStatus;
  builder_name: string;
  locality_name: string;
};

export type PathNode = { id: string; label: string; name: string };
export type PathRel = { type: string; from: string; to: string };
export type ConnectionPath = { nodes: PathNode[]; rels: PathRel[]; hops: number };

export type GraphNode = {
  id: string;
  label: string;
  name: string;
  meta?: string;
  risk?: boolean;
};
export type GraphEdge = { source: string; target: string; type: string };
export type GraphPayload = { nodes: GraphNode[]; edges: GraphEdge[] };

export type PriceEstimate = {
  locality: { id: string; name: string; city: string };
  bhk: number;
  carpet_area_sqft: number;
  reference_psf: number;
  reference_basis: 'locality' | 'adjacent' | 'city';
  sample_size: number;
  neighbours_used: string[];
  builder: { id: string; name: string; trust_score: number; band: TrustBand } | null;
  builder_premium_pct: number;
  segment_factor: number;
  estimated_psf: number;
  estimated_price: number;
  low_price: number;
  high_price: number;
  risk_adjusted_price: number;
  drivers: { label: string; effect_pct: number; detail: string }[];
  comparables: {
    project_id: string;
    project_name: string;
    builder_name: string;
    locality_name: string;
    psf: number;
    status: ProjectStatus;
  }[];
};
