export type LightingMode = 'day' | 'golden' | 'night';
export type Season = 'spring' | 'summer' | 'monsoon' | 'winter';
export type MarkerCategory = 'meeting' | 'study' | 'event' | 'shuttle' | 'note';

export interface ClassroomFacility {
  id: string;
  code: string;
  name: string;
  buildingId: string;
  floor: string;
  type: 'classroom' | 'lab' | 'office' | 'facility' | 'dining' | 'hostel' | 'sports';
  capacity?: number;
  hours: string;
  keywords: string[];
}

export interface BuildingInfo {
  id: string;
  name: string;
  use: string;
  category: 'academic' | 'admin' | 'hostel' | 'dining' | 'sports' | 'entry' | 'utility';
  px: number;
  py: number;
  top: number;
  view: number;
  face?: number;
  radius: number;
  floors: number;
  hours: string;
  architecturalNote: string;
  tags: string;
  defaultLightOn: boolean;
}

export interface CampusEvent {
  id: string;
  name: string;
  buildingId: string;
  time: string;
  category: string;
  description: string;
}

export interface CustomMarker {
  id: string;
  title: string;
  category: MarkerCategory;
  description: string;
  worldX: number;
  worldZ: number;
  createdAt: string;
  pendingSync?: boolean;
}

export interface NavNode {
  id: string;
  label: string;
  px: number;
  py: number;
  buildingId?: string;
}

// World-coordinate conversion traced from Usha Martin University campus layout (1 px ≈ 0.65 m)
export const METERS_PER_PX = 0.65;
export const WX = (px: number): number => (px - 715) * METERS_PER_PX;
export const WZ = (py: number): number => (py - 430) * METERS_PER_PX;
export const PX_FROM_WX = (wx: number): number => wx / METERS_PER_PX + 715;
export const PY_FROM_WZ = (wz: number): number => wz / METERS_PER_PX + 430;

export const BUILDINGS: BuildingInfo[] = [
  {
    id: 'gate',
    name: 'Main Gate',
    use: 'University Grand Entrance & Security',
    category: 'entry',
    px: 152,
    py: 465,
    top: 20,
    view: 105,
    face: -1.05,
    radius: 34,
    floors: 1,
    hours: 'Open 24 Hours',
    architecturalNote: 'Fluted neoclassical cream columns framing the Ranchi–Purulia Highway approach.',
    tags: 'entry entrance security visitor pass main gate highway',
    defaultLightOn: true,
  },
  {
    id: 'buspark',
    name: 'Bus Parking',
    use: 'University Shuttle & Bus Bay',
    category: 'utility',
    px: 196,
    py: 412,
    top: 7,
    view: 145,
    radius: 30,
    floors: 1,
    hours: '06:30 – 20:00',
    architecturalNote: 'Dedicated paved transit apron for campus shuttles connecting Ranchi city routes.',
    tags: 'bus transport shuttle bay transit',
    defaultLightOn: true,
  },
  {
    id: 'parking',
    name: 'Central Parking',
    use: 'Student & Faculty Vehicle Bay',
    category: 'utility',
    px: 480,
    py: 398,
    top: 6,
    view: 130,
    radius: 22,
    floors: 1,
    hours: '07:00 – 21:00',
    architecturalNote: 'Shaded tarmac bay adjacent to the central plaza and Nescafe kiosk.',
    tags: 'car bike scooter two wheeler parking',
    defaultLightOn: true,
  },
  {
    id: 'nescafe',
    name: 'Nescafe Plaza',
    use: 'Campus Coffee Kiosk & Hangout',
    category: 'dining',
    px: 484,
    py: 362,
    top: 9,
    view: 90,
    radius: 13,
    floors: 1,
    hours: '08:30 – 19:30',
    architecturalNote: 'Crimson-canopied pavilion with umbrella seating along the main boulevard.',
    tags: 'coffee tea snacks hangout kiosk meetup food',
    defaultLightOn: true,
  },
  {
    id: 'hundru',
    name: 'Hundru Hostel',
    use: "Girls' Residence Hall",
    category: 'hostel',
    px: 420,
    py: 163,
    top: 23,
    view: 168,
    face: -1.42,
    radius: 32,
    floors: 5,
    hours: 'Resident Access 24/7',
    architecturalNote: 'Five-storey courtyard residence block with cantilevered balconies and central atrium.',
    tags: 'girls hostel residence dorm warden common room',
    defaultLightOn: true,
  },
  {
    id: 'library',
    name: 'Central Library',
    use: 'Knowledge Resource Centre & Reading Halls',
    category: 'academic',
    px: 447,
    py: 231,
    top: 19,
    view: 148,
    face: -1.08,
    radius: 30,
    floors: 2,
    hours: '08:00 – 20:00',
    architecturalNote: 'Terracotta gable-roofed sanctuary with colonnaded portico nestled between the hostels.',
    tags: 'books reading quiet study archive journals wifi library',
    defaultLightOn: true,
  },
  {
    id: 'gomti',
    name: 'Gomti Hostel',
    use: "Boys' Residence Hall",
    category: 'hostel',
    px: 504,
    py: 278,
    top: 23,
    view: 168,
    face: -1.08,
    radius: 32,
    floors: 5,
    hours: 'Resident Access 24/7',
    architecturalNote: 'Courtyard-plan student residence overlooking the northern timber grove.',
    tags: 'boys hostel residence dorm mess recreation',
    defaultLightOn: true,
  },
  {
    id: 'dassam',
    name: 'Dassam Block',
    use: 'Administration, Admission Cell & Auditorium',
    category: 'admin',
    px: 546,
    py: 585,
    top: 32,
    view: 188,
    face: 2.85,
    radius: 48,
    floors: 6,
    hours: '08:30 – 17:30',
    architecturalNote: 'Flagship white modernist block anchored by a six-storey cobalt curtain-wall entrance tower facing the main campus road.',
    tags: 'admin office admission accounts registrar vc auditorium seminar',
    defaultLightOn: true,
  },
  {
    id: 'workshop',
    name: 'Engineering Workshop',
    use: 'Mechanical, CNC & Fabrication Labs',
    category: 'academic',
    px: 625,
    py: 668,
    top: 11,
    view: 130,
    radius: 20,
    floors: 1,
    hours: '09:00 – 17:00',
    architecturalNote: 'Clear-span pitched-roof industrial bay housing lathes, welding stations, and 3D prototyping.',
    tags: 'lab machine cnc fabrication mechanical carpentry',
    defaultLightOn: true,
  },
  {
    id: 'koel',
    name: 'Koel Cafeteria',
    use: 'Main Student Dining Hall & Food Court',
    category: 'dining',
    px: 675,
    py: 694,
    top: 15,
    view: 102,
    face: 2.76,
    radius: 24,
    floors: 2,
    hours: '08:00 – 21:00',
    architecturalNote: 'Warm sandstone-plaster pavilion with shaded terrace steps and rooftop dining deck.',
    tags: 'food canteen cafe lunch dinner dining snacks',
    defaultLightOn: true,
  },
  {
    id: 'ground',
    name: 'Cricket Ground',
    use: 'Championship Cricket & Athletics Oval',
    category: 'sports',
    px: 734,
    py: 575,
    top: 8,
    view: 245,
    radius: 62,
    floors: 1,
    hours: '06:00 – 22:00',
    architecturalNote: 'Mowed turf oval with central cricket pitch and four perimeter stadium floodlight masts.',
    tags: 'sports cricket football athletics pitch oval field',
    defaultLightOn: true,
  },
  {
    id: 'damodar',
    name: 'Damodar Block',
    use: 'School of Management, Commerce & Law',
    category: 'academic',
    px: 906,
    py: 576,
    top: 29,
    view: 195,
    face: -1.98,
    radius: 36,
    floors: 5,
    hours: '08:30 – 17:30',
    architecturalNote: 'Cream neoclassical academic wing featuring a curved emerald-glazed rotunda bay and columned portico.',
    tags: 'block class management mba bba law moot court commerce classrooms',
    defaultLightOn: true,
  },
  {
    id: 'baitarni',
    name: 'Baitarni Block',
    use: 'School of Engineering & Computing',
    category: 'academic',
    px: 880,
    py: 638,
    top: 29,
    view: 195,
    face: -1.98,
    radius: 40,
    floors: 5,
    hours: '08:30 – 18:00',
    architecturalNote: 'Five-storey colonnaded engineering wing with shaded verandah and high-bay computing labs.',
    tags: 'engineering btech cse ai robotics physics chemistry lab classrooms',
    defaultLightOn: true,
  },
  {
    id: 'amanat',
    name: 'Amanat Block',
    use: 'School of Nursing & Allied Health Sciences',
    category: 'academic',
    px: 962,
    py: 482,
    top: 22,
    view: 155,
    face: -1.57,
    radius: 30,
    floors: 4,
    hours: '08:30 – 17:30',
    architecturalNote: 'Contemporary healthcare academic block with louvered sunscreens, teal glass stairwell, and clinical wing.',
    tags: 'nursing medical pharmacy anatomy health clinic first aid',
    defaultLightOn: true,
  },
];

export const CLASSROOMS_AND_FACILITIES: ClassroomFacility[] = [
  // Dassam Block
  { id: 'rm-d-101', code: 'D-101', name: 'Admission Cell & Helpdesk', buildingId: 'dassam', floor: 'Ground Floor', type: 'office', capacity: 40, hours: '09:00 – 17:00', keywords: ['admission', 'counseling', 'enquiry', 'registration'] },
  { id: 'rm-d-104', code: 'D-104', name: 'Registrar & Examination Office', buildingId: 'dassam', floor: 'Ground Floor', type: 'office', capacity: 25, hours: '09:30 – 17:00', keywords: ['registrar', 'exam', 'transcript', 'id card'] },
  { id: 'rm-d-108', code: 'D-108', name: 'Accounts & Scholarship Desk', buildingId: 'dassam', floor: 'Ground Floor', type: 'office', capacity: 20, hours: '09:30 – 16:30', keywords: ['fees', 'finance', 'accounts', 'scholarship'] },
  { id: 'rm-d-201', code: 'D-201', name: 'Smart Lecture Hall D-201', buildingId: 'dassam', floor: '2nd Floor', type: 'classroom', capacity: 80, hours: '08:30 – 17:30', keywords: ['lecture', 'classroom', 'projector'] },
  { id: 'rm-d-204', code: 'D-204', name: 'Vice Chancellor Secretariat', buildingId: 'dassam', floor: '2nd Floor', type: 'office', capacity: 15, hours: '09:30 – 17:00', keywords: ['vc', 'chancellor', 'dean', 'boardroom'] },
  { id: 'rm-d-302', code: 'D-302', name: 'Dassam Central Auditorium', buildingId: 'dassam', floor: '3rd Floor', type: 'facility', capacity: 320, hours: '09:00 – 20:00', keywords: ['auditorium', 'seminar', 'convocation', 'keynote', 'stage'] },
  { id: 'rm-d-401', code: 'D-401', name: 'Placement & Career Cell', buildingId: 'dassam', floor: '4th Floor', type: 'office', capacity: 35, hours: '09:00 – 17:30', keywords: ['placement', 'internship', 'interview', 'career'] },

  // Baitarni Engineering Block
  { id: 'rm-b-102', code: 'B-102', name: 'CSE AI & Machine Learning Lab', buildingId: 'baitarni', floor: '1st Floor', type: 'lab', capacity: 60, hours: '08:30 – 18:00', keywords: ['ai', 'ml', 'computer', 'gpu', 'python', 'coding', 'cse'] },
  { id: 'rm-b-105', code: 'B-105', name: 'Applied Physics Laboratory', buildingId: 'baitarni', floor: '1st Floor', type: 'lab', capacity: 45, hours: '09:00 – 17:00', keywords: ['physics', 'optics', 'laser', 'electronics'] },
  { id: 'rm-b-201', code: 'B-201', name: 'Engineering Classroom B-201', buildingId: 'baitarni', floor: '2nd Floor', type: 'classroom', capacity: 72, hours: '08:30 – 17:30', keywords: ['btech', 'lecture', 'classroom', 'engineering'] },
  { id: 'rm-b-205', code: 'B-205', name: 'IoT & Robotics Innovation Lab', buildingId: 'baitarni', floor: '2nd Floor', type: 'lab', capacity: 40, hours: '09:00 – 18:30', keywords: ['iot', 'robotics', 'arduino', 'embedded', 'drone', 'hackathon'] },
  { id: 'rm-b-301', code: 'B-301', name: 'Cloud & Cybersecurity Lab', buildingId: 'baitarni', floor: '3rd Floor', type: 'lab', capacity: 55, hours: '09:00 – 18:00', keywords: ['cloud', 'network', 'cybersecurity', 'linux'] },
  { id: 'rm-b-304', code: 'B-304', name: 'Lecture Theatre B-304', buildingId: 'baitarni', floor: '3rd Floor', type: 'classroom', capacity: 90, hours: '08:30 – 17:30', keywords: ['theatre', 'classroom', 'mathematics'] },
  { id: 'rm-b-402', code: 'B-402', name: 'Civil & Structural Testing Lab', buildingId: 'baitarni', floor: '4th Floor', type: 'lab', capacity: 36, hours: '09:00 – 17:00', keywords: ['civil', 'concrete', 'surveying', 'cad'] },

  // Damodar Academic Block
  { id: 'rm-dm-101', code: 'DM-101', name: 'Moot Court Hall', buildingId: 'damodar', floor: '1st Floor', type: 'facility', capacity: 85, hours: '09:00 – 17:00', keywords: ['law', 'moot court', 'llb', 'legal', 'debate'] },
  { id: 'rm-dm-104', code: 'DM-104', name: 'Management Case Study Studio', buildingId: 'damodar', floor: '1st Floor', type: 'classroom', capacity: 60, hours: '08:30 – 17:30', keywords: ['mba', 'bba', 'business', 'finance', 'marketing'] },
  { id: 'rm-dm-201', code: 'DM-201', name: 'Smart Classroom DM-201', buildingId: 'damodar', floor: '2nd Floor', type: 'classroom', capacity: 68, hours: '08:30 – 17:30', keywords: ['commerce', 'economics', 'classroom'] },
  { id: 'rm-dm-206', code: 'DM-206', name: 'Media & Journalism Studio', buildingId: 'damodar', floor: '2nd Floor', type: 'lab', capacity: 30, hours: '09:00 – 18:00', keywords: ['journalism', 'podcast', 'camera', 'broadcast', 'media'] },
  { id: 'rm-dm-303', code: 'DM-303', name: 'Language & Communication Lab', buildingId: 'damodar', floor: '3rd Floor', type: 'lab', capacity: 44, hours: '09:00 – 17:00', keywords: ['english', 'communication', 'soft skills'] },

  // Amanat Nursing & Health Block
  { id: 'rm-a-101', code: 'A-101', name: 'Campus First-Aid & Medical Room', buildingId: 'amanat', floor: 'Ground Floor', type: 'facility', capacity: 12, hours: '08:00 – 20:00', keywords: ['doctor', 'nurse', 'medical', 'first aid', 'emergency', 'clinic'] },
  { id: 'rm-a-105', code: 'A-105', name: 'Anatomy & Physiology Lab', buildingId: 'amanat', floor: '1st Floor', type: 'lab', capacity: 40, hours: '09:00 – 17:00', keywords: ['anatomy', 'biology', 'medical', 'nursing'] },
  { id: 'rm-a-203', code: 'A-203', name: 'Clinical Nursing Simulation Ward', buildingId: 'amanat', floor: '2nd Floor', type: 'lab', capacity: 32, hours: '09:00 – 17:00', keywords: ['clinical', 'ward', 'nursing', 'patient', 'simulation'] },
  { id: 'rm-a-301', code: 'A-301', name: 'Pharmaceutics & Chemistry Lab', buildingId: 'amanat', floor: '3rd Floor', type: 'lab', capacity: 40, hours: '09:00 – 17:00', keywords: ['pharmacy', 'chemistry', 'biochem', 'lab'] },
  { id: 'rm-a-304', code: 'A-304', name: 'Health Sciences Classroom A-304', buildingId: 'amanat', floor: '3rd Floor', type: 'classroom', capacity: 64, hours: '08:30 – 17:30', keywords: ['classroom', 'nursing', 'lecture'] },

  // Central Library
  { id: 'rm-l-101', code: 'L-101', name: 'Main Quiet Reading Hall', buildingId: 'library', floor: 'Ground Floor', type: 'facility', capacity: 160, hours: '08:00 – 20:00', keywords: ['reading', 'study', 'books', 'quiet', 'wifi'] },
  { id: 'rm-l-104', code: 'L-104', name: 'Group Discussion Pods', buildingId: 'library', floor: 'Ground Floor', type: 'facility', capacity: 32, hours: '08:30 – 19:30', keywords: ['group study', 'pods', 'collaboration', 'whiteboard'] },
  { id: 'rm-l-202', code: 'L-202', name: 'Digital Archive & E-Journal Lab', buildingId: 'library', floor: '1st Floor', type: 'lab', capacity: 48, hours: '08:30 – 19:30', keywords: ['digital', 'ieee', 'journals', 'computers', 'research'] },

  // Workshop
  { id: 'rm-w-01', code: 'W-01', name: 'CNC Machining & Lathe Bay', buildingId: 'workshop', floor: 'Ground Floor', type: 'lab', capacity: 35, hours: '09:00 – 17:00', keywords: ['cnc', 'lathe', 'mechanical', 'workshop', 'welding'] },
  { id: 'rm-w-02', code: 'W-02', name: '3D Printing & Maker Foundry', buildingId: 'workshop', floor: 'Ground Floor', type: 'lab', capacity: 24, hours: '09:00 – 17:30', keywords: ['3d print', 'maker', 'prototype', 'fabrication'] },

  // Dining, Hostels, Sports, Transit
  { id: 'rm-k-01', code: 'K-G1', name: 'Koel Main Food Court', buildingId: 'koel', floor: 'Ground Floor', type: 'dining', capacity: 220, hours: '08:00 – 21:00', keywords: ['food', 'canteen', 'lunch', 'thali', 'beverages'] },
  { id: 'rm-k-02', code: 'K-R1', name: 'Rooftop Terrace Café', buildingId: 'koel', floor: '1st Floor', type: 'dining', capacity: 70, hours: '11:00 – 20:30', keywords: ['terrace', 'evening', 'snacks', 'hangout'] },
  { id: 'rm-n-01', code: 'NS-01', name: 'Nescafe Espresso & Bakery Bar', buildingId: 'nescafe', floor: 'Ground Floor', type: 'dining', capacity: 36, hours: '08:30 – 19:30', keywords: ['coffee', 'cold coffee', 'maggi', 'meetup'] },
  { id: 'rm-g-01', code: 'CG-01', name: 'Main Cricket Oval & Pitch', buildingId: 'ground', floor: 'Ground Level', type: 'sports', capacity: 2000, hours: '06:00 – 22:00', keywords: ['cricket', 'pitch', 'oval', 'sports', 'football', 'athletics'] },
  { id: 'rm-h-01', code: 'H-G1', name: 'Hundru Common Lounge & Warden Office', buildingId: 'hundru', floor: 'Ground Floor', type: 'hostel', capacity: 50, hours: '24 Hours', keywords: ['girls hostel', 'warden', 'lounge', 'indoor games'] },
  { id: 'rm-gm-01', code: 'G-G1', name: 'Gomti Common Room & Gym', buildingId: 'gomti', floor: 'Ground Floor', type: 'hostel', capacity: 60, hours: '06:00 – 22:00', keywords: ['boys hostel', 'gym', 'fitness', 'table tennis'] },
  { id: 'rm-gt-01', code: 'GT-01', name: 'Visitor Pass & Security Desk', buildingId: 'gate', floor: 'Ground Floor', type: 'office', capacity: 10, hours: '24 Hours', keywords: ['gate', 'security', 'entry', 'visitor'] },
  { id: 'rm-bp-01', code: 'BP-01', name: 'Ranchi City Shuttle Dispatch', buildingId: 'buspark', floor: 'Ground Level', type: 'facility', capacity: 120, hours: '06:30 – 20:00', keywords: ['bus', 'shuttle', 'ranchi', 'angara', 'transport'] },
];

export const CAMPUS_EVENTS: CampusEvent[] = [
  { id: 'ev-1', name: 'USHMA Fest Registration Desk', buildingId: 'dassam', time: '09:00 – 11:30', category: 'Welcome', description: 'Badge collection, campus pass verification, and welcome kits at the Dassam portico.' },
  { id: 'ev-2', name: 'Robotics & AI Buildathon', buildingId: 'baitarni', time: '10:30 – 16:30', category: 'Tech', description: 'Autonomous rover trials and 6-hour AI hackathon in Baitarni B-102 and B-205.' },
  { id: 'ev-3', name: 'Inter-University Literary Quiz', buildingId: 'library', time: '11:30 – 13:30', category: 'Literary', description: 'Rapid-fire trivia and debate finals inside the Central Library Reading Hall.' },
  { id: 'ev-4', name: 'Community Health & First-Aid Showcase', buildingId: 'amanat', time: '12:00 – 15:30', category: 'Health', description: 'Live clinical simulation demos and free wellness screening by Nursing scholars.' },
  { id: 'ev-5', name: 'Street Food & Acoustic Jam', buildingId: 'koel', time: '16:00 – 19:00', category: 'Culture', description: 'Regional Jharkhand cuisine stalls and student acoustic sets on the Koel Terrace.' },
  { id: 'ev-6', name: 'Floodlit Inter-College Cricket Match', buildingId: 'ground', time: '18:30 – 21:30', category: 'Sports', description: 'Evening T10 exhibition match and closing drone showcase under the Cricket Ground floodlights.' },
];

export const DEFAULT_CUSTOM_MARKERS: CustomMarker[] = [
  {
    id: 'mk-seed-1',
    title: 'Freshers Meetup Point',
    category: 'meeting',
    description: 'Meet under the red umbrellas next to Nescafe before the morning campus walk.',
    worldX: WX(484),
    worldZ: WZ(376),
    createdAt: '2026-12-07T08:00:00.000Z',
  },
  {
    id: 'mk-seed-2',
    title: 'Robotics Team Pit Stop',
    category: 'event',
    description: 'Charging station and spare batteries outside Baitarni colonnade.',
    worldX: WX(854),
    worldZ: WZ(634),
    createdAt: '2026-12-07T08:15:00.000Z',
  },
];

// Traced campus road network & terrain polygons from the authentic UMU layout
export const CAMPUS_BOUND: [number, number][] = [
  [362, 72], [380, 69], [443, 93], [448, 180], [520, 260], [542, 292], [532, 335], [560, 385],
  [576, 410], [700, 478], [810, 495], [830, 445], [960, 345], [946, 318], [972, 320], [970, 362],
  [1060, 375], [1086, 372], [1105, 405], [1118, 382], [1205, 382], [1215, 343], [1245, 345], [1262, 372],
  [1312, 377], [1285, 500], [1255, 600], [1128, 550], [1090, 640], [1032, 632], [1015, 690], [975, 682],
  [960, 710], [866, 686], [855, 712], [778, 705], [768, 750], [712, 745], [684, 793], [668, 790],
  [678, 725], [505, 660], [462, 448], [478, 362], [425, 375], [410, 382], [410, 425], [355, 425],
  [345, 475], [235, 455], [202, 532], [150, 505], [125, 455], [165, 380], [275, 408], [285, 335],
  [325, 392], [405, 378], [395, 280], [380, 243], [325, 232], [305, 165], [368, 138],
];

export const CAMPUS_ROADS: Array<[number, [number, number][]]> = [
  [9, [[140, 474], [170, 456], [280, 418], [400, 380], [455, 352], [497, 336]]],
  [6, [[497, 336], [466, 308], [428, 274], [398, 226], [378, 190], [372, 150]]],
  [7, [[497, 336], [520, 368], [528, 430], [540, 495], [588, 520], [608, 570], [638, 632], [690, 668], [712, 698], [690, 742], [676, 800], [668, 860]]],
  [5, [[690, 668], [742, 682], [800, 665], [842, 622], [858, 560], [912, 492], [932, 430], [978, 395]]],
  [4, [[800, 665], [760, 668]]],
];

export const HIGHWAY_PATH: [number, number][] = [
  [-60, 150], [0, 235], [62, 340], [122, 445], [165, 555], [232, 660], [305, 800], [350, 900],
];

export const CAMPUS_POND: [number, number][] = [
  [385, 545], [462, 540], [470, 645], [455, 655], [385, 650], [376, 600],
];

// Graph nodes along the campus road network for accurate road-following navigation
export const NAV_NODES: NavNode[] = [
  { id: 'n_gate', label: 'Main Gate Entry', px: 152, py: 465, buildingId: 'gate' },
  { id: 'n_r1', label: 'Entry Boulevard', px: 174, py: 454 },
  { id: 'n_buspark', label: 'Bus Parking Bay', px: 196, py: 418, buildingId: 'buspark' },
  { id: 'n_r2', label: 'West Avenue', px: 280, py: 418 },
  { id: 'n_r3', label: 'Plaza Approach', px: 400, py: 380 },
  { id: 'n_parking', label: 'Central Parking', px: 478, py: 392, buildingId: 'parking' },
  { id: 'n_nescafe', label: 'Nescafe Plaza', px: 472, py: 356, buildingId: 'nescafe' },
  { id: 'n_hub', label: 'Central Campus Junction', px: 497, py: 336 },

  // North Hostel & Library Road
  { id: 'n_gomti_rd', label: 'Gomti Road', px: 466, py: 308 },
  { id: 'n_gomti', label: 'Gomti Hostel Entrance', px: 472, py: 298, buildingId: 'gomti' },
  { id: 'n_lib_rd', label: 'Library Crossing', px: 428, py: 274 },
  { id: 'n_library', label: 'Central Library Portico', px: 420, py: 248, buildingId: 'library' },
  { id: 'n_h_rd', label: 'North Hostel Walk', px: 398, py: 226 },
  { id: 'n_hundru', label: 'Hundru Hostel Gate', px: 382, py: 170, buildingId: 'hundru' },

  // South Central Spine
  { id: 'n_s1', label: 'Boulevard South', px: 520, py: 368 },
  { id: 'n_s2', label: 'Pond Overlook', px: 528, py: 430 },
  { id: 'n_s3', label: 'Admin Turnoff', px: 540, py: 495 },
  { id: 'n_s4', label: 'Dassam North Plaza', px: 588, py: 520 },
  { id: 'n_dassam', label: 'Dassam Administration', px: 550, py: 512, buildingId: 'dassam' },
  { id: 'n_s5', label: 'Dassam Forecourt', px: 608, py: 570 },
  { id: 'n_ground_w', label: 'Cricket Ground West Gate', px: 654, py: 572 },
  { id: 'n_ground', label: 'Cricket Ground Pavilion', px: 720, py: 582, buildingId: 'ground' },
  { id: 'n_s6', label: 'Workshop Turn', px: 638, py: 632 },
  { id: 'n_workshop', label: 'Engineering Workshop', px: 626, py: 656, buildingId: 'workshop' },
  { id: 'n_koel_jct', label: 'Cafeteria Junction', px: 690, py: 668 },
  { id: 'n_koel', label: 'Koel Cafeteria Steps', px: 682, py: 688, buildingId: 'koel' },

  // East Academic Promenade
  { id: 'n_e1', label: 'South Academic Walk', px: 742, py: 682 },
  { id: 'n_e2', label: 'Baitarni Plaza', px: 800, py: 665 },
  { id: 'n_baitarni', label: 'Baitarni Engineering Block', px: 854, py: 634, buildingId: 'baitarni' },
  { id: 'n_damodar', label: 'Damodar Academic Portico', px: 872, py: 574, buildingId: 'damodar' },
  { id: 'n_e3', label: 'East Academic Avenue', px: 858, py: 560 },
  { id: 'n_e4', label: 'Nursing Block Approach', px: 912, py: 492 },
  { id: 'n_amanat', label: 'Amanat Nursing Block', px: 934, py: 482, buildingId: 'amanat' },
];

export const NAV_EDGES: Array<[string, string, string]> = [
  ['n_gate', 'n_r1', 'Main Entrance Avenue'],
  ['n_r1', 'n_buspark', 'Bus Bay Drive'],
  ['n_r1', 'n_r2', 'Main Campus Boulevard'],
  ['n_buspark', 'n_r2', 'Transit Connector'],
  ['n_r2', 'n_r3', 'Main Campus Boulevard'],
  ['n_r3', 'n_parking', 'Parking Access Lane'],
  ['n_r3', 'n_nescafe', 'Nescafe Promenade'],
  ['n_parking', 'n_nescafe', 'Plaza Walkway'],
  ['n_nescafe', 'n_hub', 'Central Plaza Drive'],
  ['n_hub', 'n_gomti_rd', 'Hostel Road'],
  ['n_gomti_rd', 'n_gomti', 'Gomti Entry Path'],
  ['n_gomti_rd', 'n_lib_rd', 'Hostel Road'],
  ['n_lib_rd', 'n_library', 'Library Walk'],
  ['n_lib_rd', 'n_h_rd', 'North Campus Road'],
  ['n_library', 'n_h_rd', 'Library North Path'],
  ['n_h_rd', 'n_hundru', 'Hundru Courtyard Path'],
  ['n_hub', 'n_s1', 'Central Spine Avenue'],
  ['n_s1', 'n_parking', 'East Parking Walk'],
  ['n_s1', 'n_s2', 'Central Spine Avenue'],
  ['n_s2', 'n_s3', 'Pond Overlook Road'],
  ['n_s3', 'n_s4', 'Dassam Avenue'],
  ['n_s3', 'n_dassam', 'Dassam Entrance Steps'],
  ['n_s4', 'n_dassam', 'Dassam Plaza Approach'],
  ['n_s4', 'n_s5', 'Dassam Forecourt Drive'],
  ['n_s5', 'n_ground_w', 'Cricket Oval Walkway'],
  ['n_ground_w', 'n_ground', 'Oval Perimeter Path'],
  ['n_s5', 'n_s6', 'Workshop Road'],
  ['n_s6', 'n_workshop', 'Workshop Forecourt'],
  ['n_s6', 'n_koel_jct', 'Cafeteria Avenue'],
  ['n_koel_jct', 'n_koel', 'Koel Terrace Steps'],
  ['n_koel_jct', 'n_e1', 'Academic Link Road'],
  ['n_e1', 'n_e2', 'Engineering Promenade'],
  ['n_e2', 'n_baitarni', 'Baitarni Colonnade'],
  ['n_baitarni', 'n_damodar', 'Academic Forecourt Walk'],
  ['n_damodar', 'n_ground', 'Oval East Walkway'],
  ['n_e2', 'n_e3', 'East Academic Avenue'],
  ['n_e3', 'n_damodar', 'Damodar Plaza'],
  ['n_e3', 'n_e4', 'Health Sciences Road'],
  ['n_e4', 'n_amanat', 'Amanat Entrance Path'],
  ['n_damodar', 'n_amanat', 'North Academic Footpath'],
];

export interface SeasonVisualConfig {
  id: Season;
  label: string;
  tagline: string;
  foliageHexes: number[];
  grassTint: number;
  groundTint: number;
  skyDayHex: number;
  skyGoldenHex: number;
  skyNightHex: number;
  fogDensityMultiplier: number;
  particleType: 'petals' | 'fireflies' | 'rain' | 'mist';
}

export const SEASON_CONFIGS: Record<Season, SeasonVisualConfig> = {
  spring: {
    id: 'spring',
    label: 'Spring',
    tagline: 'Blossoming canopy & bright Jharkhand skies',
    foliageHexes: [0x5d8d46, 0x76a853, 0xd98aa3, 0x8db658],
    grassTint: 0x83b050,
    groundTint: 0xbbb289,
    skyDayHex: 0xd4e7f7,
    skyGoldenHex: 0xf0be91,
    skyNightHex: 0x0b1528,
    fogDensityMultiplier: 1.0,
    particleType: 'petals',
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    tagline: 'Sun-drenched sandstone & vivid emerald turf',
    foliageHexes: [0x4c7337, 0x628741, 0x3e6230, 0x79964a],
    grassTint: 0x7ba347,
    groundTint: 0xc2b285,
    skyDayHex: 0xcce3f5,
    skyGoldenHex: 0xeca56b,
    skyNightHex: 0x0a1324,
    fogDensityMultiplier: 0.9,
    particleType: 'fireflies',
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon',
    tagline: 'Lush rain-washed greens & dramatic clouds',
    foliageHexes: [0x2f5f35, 0x3f7841, 0x244f2d, 0x4b8749],
    grassTint: 0x568b43,
    groundTint: 0x8f9272,
    skyDayHex: 0x9eb2c4,
    skyGoldenHex: 0x8e848c,
    skyNightHex: 0x09111d,
    fogDensityMultiplier: 1.35,
    particleType: 'rain',
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    tagline: 'Crisp golden foliage & cool morning mist',
    foliageHexes: [0x768249, 0xa87d43, 0x5c7246, 0xc0954d],
    grassTint: 0x83965a,
    groundTint: 0xb8ad90,
    skyDayHex: 0xdbe6ef,
    skyGoldenHex: 0xe6b58f,
    skyNightHex: 0x0c162b,
    fogDensityMultiplier: 1.25,
    particleType: 'mist',
  },
};

export function getBuildingById(id: string): BuildingInfo | undefined {
  return BUILDINGS.find((b) => b.id === id);
}
