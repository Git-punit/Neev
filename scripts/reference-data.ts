/**
 * Geography is real: these are actual Indian cities, localities and the
 * micromarkets they sit in, with 2026 price levels in the right order of
 * magnitude. Every company, person, project and court case generated on top of
 * it is fictional — see the note in the README.
 */

export type LocalityDef = {
  name: string;
  zone: string;
  base_psf: number;
  yoy_growth: number;
};

export type CityDef = {
  name: string;
  state: string;
  rera: string;
  tier: number;
  localities: LocalityDef[];
};

export const CITIES: CityDef[] = [
  {
    name: 'Bengaluru',
    state: 'Karnataka',
    rera: 'K-RERA',
    tier: 1,
    localities: [
      { name: 'Whitefield', zone: 'East', base_psf: 8600, yoy_growth: 9.1 },
      { name: 'Marathahalli', zone: 'East', base_psf: 8200, yoy_growth: 7.4 },
      { name: 'Bellandur', zone: 'East', base_psf: 9800, yoy_growth: 8.2 },
      { name: 'Sarjapur Road', zone: 'South East', base_psf: 9200, yoy_growth: 11.3 },
      { name: 'Electronic City', zone: 'South East', base_psf: 6300, yoy_growth: 6.8 },
      { name: 'HSR Layout', zone: 'South East', base_psf: 13500, yoy_growth: 8.9 },
      { name: 'Koramangala', zone: 'Central', base_psf: 18200, yoy_growth: 6.2 },
      { name: 'Indiranagar', zone: 'Central', base_psf: 19400, yoy_growth: 5.4 },
      { name: 'JP Nagar', zone: 'South', base_psf: 11200, yoy_growth: 7.1 },
      { name: 'Kanakapura Road', zone: 'South', base_psf: 7400, yoy_growth: 9.6 },
      { name: 'Bannerghatta Road', zone: 'South', base_psf: 8900, yoy_growth: 7.8 },
      { name: 'Hebbal', zone: 'North', base_psf: 11800, yoy_growth: 10.2 },
      { name: 'Yelahanka', zone: 'North', base_psf: 8100, yoy_growth: 9.4 },
      { name: 'Devanahalli', zone: 'North', base_psf: 6200, yoy_growth: 13.5 },
      { name: 'Thanisandra', zone: 'North', base_psf: 8700, yoy_growth: 9.9 },
      { name: 'Rajajinagar', zone: 'West', base_psf: 13100, yoy_growth: 5.9 },
      { name: 'Kengeri', zone: 'West', base_psf: 6000, yoy_growth: 8.3 },
    ],
  },
  {
    name: 'Mumbai MMR',
    state: 'Maharashtra',
    rera: 'MahaRERA',
    tier: 1,
    localities: [
      { name: 'Powai', zone: 'Central Suburbs', base_psf: 27500, yoy_growth: 5.1 },
      { name: 'Chembur', zone: 'Central Suburbs', base_psf: 24200, yoy_growth: 6.0 },
      { name: 'Mulund', zone: 'Central Suburbs', base_psf: 21800, yoy_growth: 6.4 },
      { name: 'Wadala', zone: 'Central Suburbs', base_psf: 29400, yoy_growth: 4.8 },
      { name: 'Andheri East', zone: 'Western Suburbs', base_psf: 26100, yoy_growth: 5.3 },
      { name: 'Goregaon East', zone: 'Western Suburbs', base_psf: 23600, yoy_growth: 6.1 },
      { name: 'Borivali West', zone: 'Western Suburbs', base_psf: 22400, yoy_growth: 5.7 },
      { name: 'Kandivali East', zone: 'Western Suburbs', base_psf: 21100, yoy_growth: 6.3 },
      { name: 'Thane West', zone: 'Thane', base_psf: 16200, yoy_growth: 8.2 },
      { name: 'Ghodbunder Road', zone: 'Thane', base_psf: 13400, yoy_growth: 9.4 },
      { name: 'Dombivli East', zone: 'Kalyan Belt', base_psf: 9200, yoy_growth: 8.8 },
      { name: 'Kalyan West', zone: 'Kalyan Belt', base_psf: 8600, yoy_growth: 9.1 },
      { name: 'Panvel', zone: 'Navi Mumbai', base_psf: 9800, yoy_growth: 12.4 },
      { name: 'Kharghar', zone: 'Navi Mumbai', base_psf: 13900, yoy_growth: 10.7 },
      { name: 'Ulwe', zone: 'Navi Mumbai', base_psf: 11200, yoy_growth: 14.2 },
    ],
  },
  {
    name: 'Delhi NCR',
    state: 'Haryana',
    rera: 'HRERA',
    tier: 1,
    localities: [
      { name: 'Golf Course Extension Road', zone: 'Gurugram South', base_psf: 15200, yoy_growth: 11.8 },
      { name: 'Sohna Road', zone: 'Gurugram South', base_psf: 11400, yoy_growth: 9.2 },
      { name: 'Sector 79 Gurugram', zone: 'New Gurugram', base_psf: 10600, yoy_growth: 13.1 },
      { name: 'Dwarka Expressway', zone: 'New Gurugram', base_psf: 12800, yoy_growth: 15.4 },
      { name: 'Sector 102 Gurugram', zone: 'New Gurugram', base_psf: 11900, yoy_growth: 14.0 },
      { name: 'Noida Sector 150', zone: 'Noida', base_psf: 10400, yoy_growth: 12.6 },
      { name: 'Noida Sector 137', zone: 'Noida', base_psf: 8900, yoy_growth: 9.7 },
      { name: 'Noida Extension', zone: 'Greater Noida West', base_psf: 7100, yoy_growth: 11.2 },
      { name: 'Greater Noida West', zone: 'Greater Noida West', base_psf: 6800, yoy_growth: 10.4 },
      { name: 'Raj Nagar Extension', zone: 'Ghaziabad', base_psf: 5600, yoy_growth: 8.6 },
      { name: 'Indirapuram', zone: 'Ghaziabad', base_psf: 8200, yoy_growth: 6.9 },
      { name: 'Dwarka', zone: 'West Delhi', base_psf: 14600, yoy_growth: 5.2 },
    ],
  },
  {
    name: 'Hyderabad',
    state: 'Telangana',
    rera: 'TG-RERA',
    tier: 1,
    localities: [
      { name: 'Gachibowli', zone: 'West', base_psf: 11400, yoy_growth: 9.8 },
      { name: 'Kokapet', zone: 'West', base_psf: 10200, yoy_growth: 14.6 },
      { name: 'Tellapur', zone: 'West', base_psf: 8100, yoy_growth: 12.9 },
      { name: 'Kondapur', zone: 'West', base_psf: 9600, yoy_growth: 8.4 },
      { name: 'Manikonda', zone: 'West', base_psf: 8300, yoy_growth: 7.9 },
      { name: 'Narsingi', zone: 'South West', base_psf: 8800, yoy_growth: 11.4 },
      { name: 'Bachupally', zone: 'North West', base_psf: 6700, yoy_growth: 10.1 },
      { name: 'Miyapur', zone: 'North West', base_psf: 6900, yoy_growth: 8.7 },
      { name: 'Kompally', zone: 'North', base_psf: 6200, yoy_growth: 9.3 },
      { name: 'Uppal', zone: 'East', base_psf: 5800, yoy_growth: 7.2 },
    ],
  },
  {
    name: 'Pune',
    state: 'Maharashtra',
    rera: 'MahaRERA',
    tier: 1,
    localities: [
      { name: 'Hinjawadi', zone: 'West', base_psf: 8400, yoy_growth: 9.2 },
      { name: 'Wakad', zone: 'West', base_psf: 9600, yoy_growth: 8.1 },
      { name: 'Baner', zone: 'West', base_psf: 11800, yoy_growth: 7.6 },
      { name: 'Balewadi', zone: 'West', base_psf: 11200, yoy_growth: 8.9 },
      { name: 'Ravet', zone: 'North West', base_psf: 7800, yoy_growth: 10.3 },
      { name: 'Kharadi', zone: 'East', base_psf: 12100, yoy_growth: 10.8 },
      { name: 'Wagholi', zone: 'East', base_psf: 6900, yoy_growth: 9.5 },
      { name: 'Hadapsar', zone: 'East', base_psf: 9100, yoy_growth: 7.3 },
      { name: 'Undri', zone: 'South', base_psf: 7200, yoy_growth: 8.8 },
      { name: 'Kothrud', zone: 'Central', base_psf: 13400, yoy_growth: 6.1 },
    ],
  },
  {
    name: 'Chennai',
    state: 'Tamil Nadu',
    rera: 'TN-RERA',
    tier: 1,
    localities: [
      { name: 'Thoraipakkam', zone: 'OMR', base_psf: 8200, yoy_growth: 8.4 },
      { name: 'Perungudi', zone: 'OMR', base_psf: 8700, yoy_growth: 7.9 },
      { name: 'Sholinganallur', zone: 'OMR', base_psf: 7400, yoy_growth: 9.1 },
      { name: 'Pallikaranai', zone: 'South', base_psf: 6800, yoy_growth: 8.2 },
      { name: 'Porur', zone: 'West', base_psf: 7900, yoy_growth: 8.7 },
      { name: 'Ambattur', zone: 'West', base_psf: 6300, yoy_growth: 7.5 },
      { name: 'Avadi', zone: 'North West', base_psf: 5200, yoy_growth: 8.0 },
      { name: 'Guduvanchery', zone: 'GST Road', base_psf: 5100, yoy_growth: 9.4 },
    ],
  },
  {
    name: 'Ahmedabad',
    state: 'Gujarat',
    rera: 'GujRERA',
    tier: 2,
    localities: [
      { name: 'SG Highway', zone: 'West', base_psf: 7400, yoy_growth: 8.6 },
      { name: 'Shela', zone: 'West', base_psf: 5900, yoy_growth: 11.2 },
      { name: 'Bopal', zone: 'West', base_psf: 6400, yoy_growth: 8.1 },
      { name: 'Chandkheda', zone: 'North', base_psf: 5100, yoy_growth: 7.4 },
      { name: 'Vastrapur', zone: 'Central', base_psf: 9200, yoy_growth: 6.3 },
    ],
  },
  {
    name: 'Kolkata',
    state: 'West Bengal',
    rera: 'WB-RERA',
    tier: 1,
    localities: [
      { name: 'New Town', zone: 'East', base_psf: 6900, yoy_growth: 8.2 },
      { name: 'Rajarhat', zone: 'East', base_psf: 6100, yoy_growth: 7.8 },
      { name: 'EM Bypass', zone: 'South East', base_psf: 8400, yoy_growth: 6.4 },
      { name: 'Behala', zone: 'South West', base_psf: 5300, yoy_growth: 5.9 },
      { name: 'Howrah', zone: 'West', base_psf: 4900, yoy_growth: 6.7 },
    ],
  },
];

export const BUILDER_PREFIXES = [
  'Aarambh', 'Avanti', 'Chitrakoot', 'Dharani', 'Girivan', 'Hemadri', 'Jalvayu',
  'Kaveri', 'Lakshya', 'Madhuban', 'Nandanvan', 'Prithvi', 'Raghavendra',
  'Samvriddhi', 'Tapasya', 'Utkarsh', 'Vasundhara', 'Bhoomija', 'Chaitanya',
  'Devrai', 'Nirvaan', 'Saptarshi', 'Trishul', 'Arka', 'Manthan', 'Kshitij',
  'Shilpkar', 'Anuvrat', 'Panchtatva', 'Rudraksh', 'Suvarna', 'Vaanya',
  'Ojas', 'Ekaant', 'Gharaunda', 'Indraneel', 'Jyotirmay', 'Kalash',
  'Meghdoot', 'Neelkanth', 'Oorja', 'Pratiksha', 'Sthapatya', 'Vistaar',
];

export const BUILDER_SUFFIXES = [
  'Estates', 'Realty', 'Infra', 'Buildcon', 'Projects', 'Developers',
  'Habitat', 'Constructions', 'Landmarks', 'Spaces', 'Infratech', 'Ventures',
  'Nirman', 'Group',
];

export const PROJECT_WORDS = [
  'Aranya', 'Vistas', 'Meadows', 'Serene', 'Heights', 'Crest', 'Bloom', 'Grove',
  'Enclave', 'Woods', 'Origin', 'Aura', 'Elysia', 'Ivory', 'Emerald', 'Tranquil',
  'Sanctuary', 'Horizon', 'Panorama', 'Symphony', 'Legacy', 'Riviera', 'Solitaire',
  'Cascade', 'Verdant', 'Aurum', 'Amara', 'Anantam', 'Nakshatra', 'Prisma',
  'Trellis', 'Aspen', 'Lumina', 'Vantage', 'Terraces', 'Courtyard', 'Pavilion',
  'Greens', 'Boulevard', 'Sanctum', 'Sereno', 'Altura', 'Casa', 'Nivaas',
];

export const CONTRACTOR_NAMES = [
  'Vindhya Civil Works', 'Sahyadri Structures', 'Kaveri Formwork', 'Deccan Piling',
  'Nilgiri MEP Services', 'Aravalli Steelworks', 'Bhima Infra Services',
  'Chambal Foundations', 'Godavari Interiors', 'Satpura Facades',
  'Tungabhadra Engineering', 'Zanskar Elevators', 'Palar Plumbing Works',
  'Sutlej Electricals', 'Damodar Waterproofing', 'Krishna Precast',
  'Bhagirathi Earthmovers', 'Mandovi Aluminium', 'Sabarmati Site Services',
  'Periyar Glazing', 'Teesta Scaffolding', 'Beas Concrete', 'Yamuna Fitouts',
  'Luni Landscaping', 'Ghaggar Site Logistics', 'Musi Fire Systems',
  'Tapti HVAC', 'Sharavathi Civil', 'Indravati Roofing', 'Wainganga Contractors',
];

export const FIRST_NAMES = [
  'Rajeev', 'Anita', 'Suresh', 'Meera', 'Vikram', 'Priya', 'Arun', 'Kavitha',
  'Devendra', 'Shalini', 'Manoj', 'Rekha', 'Nitin', 'Sunita', 'Harish', 'Deepa',
  'Praveen', 'Lata', 'Sanjay', 'Nandini', 'Girish', 'Asha', 'Vinod', 'Sneha',
  'Ramesh', 'Jyoti', 'Ashok', 'Bhavna', 'Kiran', 'Poonam', 'Mahesh', 'Ritu',
  'Naveen', 'Swati', 'Rohit', 'Anjali', 'Pankaj', 'Vandana', 'Yogesh', 'Neha',
];

export const LAST_NAMES = [
  'Sharma', 'Iyer', 'Reddy', 'Kulkarni', 'Banerjee', 'Nair', 'Chauhan', 'Desai',
  'Rao', 'Menon', 'Joshi', 'Malhotra', 'Pillai', 'Ghosh', 'Shetty', 'Bhatt',
  'Verma', 'Naidu', 'Gowda', 'Sinha', 'Trivedi', 'Kaul', 'Mehrotra', 'Patil',
  'Chatterjee', 'Saxena', 'Deshpande', 'Hegde', 'Mukherjee', 'Agarwal',
];

export const LITIGATION_TYPES = [
  'delayed possession', 'refund with interest', 'deviation from sanctioned plan',
  'common-area handover', 'insolvency petition', 'title dispute',
  'construction quality', 'unfair trade practice',
];

export const CONTRACTOR_SCOPES = [
  'civil structure', 'MEP', 'facade', 'interiors', 'piling and foundation',
  'landscaping', 'elevators', 'waterproofing',
];
