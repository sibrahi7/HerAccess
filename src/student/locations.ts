// Transcribed from the eight Changing the Cycle screenshots supplied on Dec 23, 2026.
// These are published placement descriptions, not live stock measurements.
// Missing floor numbers remain null. Map-center coordinates are NOT station coordinates.
export type FixtureKind = 'dispenser' | 'basket' | 'unspecified';
export type DirectoryPoint = Readonly<{
  id: string;
  floor: string | null;
  description: string;
  fixture: FixtureKind;
}>;
export type DirectoryBuilding = Readonly<{
  id: string;
  name: string;
  region: 'Residence Halls' | 'North Campus' | 'Mid-Campus' | 'South Campus' | 'West Campus';
  locations: readonly DirectoryPoint[];
  pending: readonly Readonly<{ description: string; reason: string }>[];
  comingSoon: readonly string[];
}>;
export type ReportableLocation = DirectoryPoint &
  Readonly<{
    buildingId: string;
    buildingName: string;
    region: DirectoryBuilding['region'];
    label: string;
    latitude: number | null;
    longitude: number | null;
  }>;

export const LOCATION_DIRECTORY: readonly DirectoryBuilding[] = [
  {
    id: 'downing',
    name: 'Downing Hall',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-downing-f1-gn',
        floor: 'Floor 1',
        description: 'Gender-neutral bathroom near the vending machines',
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'phelps-sellers',
    name: 'Phelps/Sellers',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-phelps-sellers-desk-womens',
        floor: null,
        description: "Public women's bathroom behind the front desk",
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'walton-putnam',
    name: 'Walton/Putnam',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-walton-putnam-desk-womens',
        floor: null,
        description: "Public women's bathroom behind the front desk",
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'lakeview',
    name: 'Lakeview',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-lakeview-desk-gn',
        floor: null,
        description: 'Gender-neutral bathroom down the hall from the front desk',
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'village-commons',
    name: 'The Village Commons',
    region: 'Residence Halls',
    locations: [],
    pending: [
      {
        description: 'Both first-floor bathrooms',
        reason: 'Two dispensers are listed, but the individual restrooms are not identified.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'wise',
    name: 'Wise Hall',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-wise-f1-gn',
        floor: 'Floor 1',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'westview',
    name: 'Westview',
    region: 'Residence Halls',
    locations: [
      {
        id: 'ctc-westview-desk-gn',
        floor: null,
        description: 'Gender-neutral bathroom down the hall from the front desk',
        fixture: 'unspecified',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'childrens-institute',
    name: "Children's Institute",
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-childrens-institute-north-womens',
        floor: null,
        description: "Women's bathroom on the north side of the building",
        fixture: 'basket',
      },
      {
        id: 'ctc-childrens-institute-north-mens',
        floor: null,
        description: "Men's bathroom on the north side of the building",
        fixture: 'basket',
      },
      {
        id: 'ctc-childrens-institute-other-side-gn',
        floor: null,
        description: 'Inside the gender-neutral bathroom on the other side of the building',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'crossroads',
    name: 'CrossRoads Marketplace',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-crossroads-main-womens',
        floor: 'Main floor',
        description: "Inside the women's bathroom",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'dps',
    name: 'DPS',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-dps-mens-locker',
        floor: null,
        description: "Men's locker room",
        fixture: 'basket',
      },
      {
        id: 'ctc-dps-womens-locker',
        floor: null,
        description: "Women's locker room",
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'eastern-eateries',
    name: 'Eastern Eateries',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-eastern-eateries-outside-gn',
        floor: null,
        description: 'Outside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'windgate',
    name: 'Windgate Arts Complex',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-windgate-womens',
        floor: null,
        description: "Inside the women's bathroom",
        fixture: 'dispenser',
      },
    ],
    pending: [
      {
        description: 'Gender-neutral bathrooms',
        reason:
          'The source lists baskets in multiple gender-neutral bathrooms without identifying each room.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'student-center',
    name: 'Student Center',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-student-center-f1-gn',
        floor: 'Floor 1',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
      {
        id: 'ctc-student-center-f2-gn',
        floor: 'Floor 2',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
      {
        id: 'ctc-student-center-f3-information-desk',
        floor: 'Floor 3',
        description: 'At the information desk',
        fixture: 'basket',
      },
    ],
    pending: [
      {
        description: "Floor 3, outside the men's and women's bathrooms",
        reason:
          'Confirm whether this describes one shared dispenser or separate dispensers, and identify each placement.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'commons',
    name: 'The Commons',
    region: 'North Campus',
    locations: [
      {
        id: 'ctc-commons-dish-dropoff-gn',
        floor: null,
        description: 'Inside the gender-neutral bathroom across from dish drop-off',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'alexander',
    name: 'Alexander Music Building',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-alexander-f1-lounge',
        floor: 'Floor 1',
        description: 'Student Lounge',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'bowen',
    name: 'Bowen Field House',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-bowen-main-womens',
        floor: 'Main floor',
        description: "Outside the women's bathroom",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'halle',
    name: 'Halle Library',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-halle-ground-womens-g07a',
        floor: 'Ground floor',
        description: "Outside the women's bathroom near the G07A Lab",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'judy-sturgis-hill',
    name: 'Judy Sturgis Hill Building',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-judy-sturgis-hill-womens-108',
        floor: null,
        description: "Outside the women's bathroom by Room 108",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'king',
    name: 'King Hall',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-king-outside-womens',
        floor: null,
        description: "Outside the women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-king-inside-mens',
        floor: null,
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-king-inside-womens',
        floor: null,
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [
      {
        description: 'Office basket',
        reason: 'The source does not identify which office contains the basket.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'marshall',
    name: 'Marshall',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-marshall-f1-womens',
        floor: 'Floor 1',
        description: "Inside the women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-marshall-f2-gn',
        floor: 'Floor 2',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'porter',
    name: 'Porter',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-porter-f2-lounge',
        floor: 'Floor 2',
        description: 'Student Lounge',
        fixture: 'dispenser',
      },
      {
        id: 'ctc-porter-f2-mens',
        floor: 'Floor 2',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-porter-f2-womens',
        floor: 'Floor 2',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'pray-harrold',
    name: 'Pray Harrold',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-pray-harrold-f2-womens',
        floor: 'Floor 2',
        description: "Across from the women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-pray-harrold-main-mens',
        floor: 'Main floor',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-pray-harrold-main-womens',
        floor: 'Main floor',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [
      {
        description: 'Third-floor dispenser',
        reason: 'The floor is listed, but the room or exact placement is not identified.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'rackham',
    name: 'Rackham Hall',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-rackham-f2-gn',
        floor: 'Floor 2',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'rec-im',
    name: 'Rec/IM',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-rec-im-outside-gn',
        floor: null,
        description: 'Outside the gender-neutral bathrooms',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'roosevelt',
    name: 'Roosevelt',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-roosevelt-main-mens',
        floor: 'Main floor',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-roosevelt-main-womens',
        floor: 'Main floor',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-roosevelt-main-gn',
        floor: 'Main floor',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'sill',
    name: 'Sill Hall',
    region: 'Mid-Campus',
    locations: [
      {
        id: 'ctc-sill-f2-gn',
        floor: 'Floor 2',
        description: 'Inside the gender-neutral bathroom',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'boone',
    name: 'Boone Hall',
    region: 'South Campus',
    locations: [],
    pending: [
      {
        description: "Men's bathrooms on all three floors",
        reason:
          'The floor labels and individual restrooms are not listed; do not assume floors 1, 2, and 3.',
      },
      {
        description: "Women's bathrooms on all three floors",
        reason:
          'The floor labels and individual restrooms are not listed; do not assume floors 1, 2, and 3.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'briggs',
    name: 'Briggs Hall',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-briggs-main-mens',
        floor: 'Main floor',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-briggs-main-womens',
        floor: 'Main floor',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'ford',
    name: 'Ford Hall',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-ford-main-mens',
        floor: 'Main floor',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-ford-main-womens',
        floor: 'Main floor',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'honors',
    name: 'Honors College',
    region: 'South Campus',
    locations: [],
    pending: [
      {
        description: "Men's bathrooms on both floors",
        reason: 'The two floor labels and individual restrooms need confirmation.',
      },
      {
        description: "Women's bathrooms on both floors",
        reason: 'The two floor labels and individual restrooms need confirmation.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'mark-jefferson',
    name: 'Mark Jefferson',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-mark-jefferson-f1-vending-131',
        floor: 'Floor 1',
        description: 'Vending area by Room 131',
        fixture: 'dispenser',
      },
      {
        id: 'ctc-mark-jefferson-f1-mens',
        floor: 'Floor 1',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-mark-jefferson-f1-womens',
        floor: 'Floor 1',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-mark-jefferson-f2-near-bathrooms',
        floor: 'Floor 2',
        description: 'Near the bathrooms',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'mckenny',
    name: 'McKenny Hall',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-mckenny-f2-service-emu',
        floor: 'Floor 2',
        description: 'Vending area by Service EMU',
        fixture: 'dispenser',
      },
      {
        id: 'ctc-mckenny-f2-mens',
        floor: 'Floor 2',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
      {
        id: 'ctc-mckenny-f2-womens',
        floor: 'Floor 2',
        description: "Inside the women's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'pease',
    name: 'Pease Auditorium',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-pease-womens',
        floor: null,
        description: "Inside the women's bathroom",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: ['Basket — described as coming soon'],
  },
  {
    id: 'pierce',
    name: 'Pierce Hall',
    region: 'South Campus',
    locations: [],
    pending: [
      {
        description: "Men's bathrooms on all four floors",
        reason: 'The four floor labels and individual restrooms need confirmation.',
      },
      {
        description: "Women's bathrooms on all four floors",
        reason: 'The four floor labels and individual restrooms need confirmation.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'sherzer',
    name: 'Sherzer Hall',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-sherzer-ground-womens',
        floor: 'Ground floor',
        description: "Inside the women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-sherzer-f1-mens',
        floor: 'Floor 1',
        description: "Inside the men's bathroom",
        fixture: 'basket',
      },
    ],
    pending: [
      {
        description: 'Basket by the drinking fountain',
        reason:
          'Confirm its floor and exact placement, and whether it is distinct from the bathroom basket.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'strong',
    name: 'Strong Hall',
    region: 'South Campus',
    locations: [
      {
        id: 'ctc-strong-gn-132',
        floor: null,
        description: 'Gender-neutral bathroom, Room 132',
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [],
  },
  {
    id: 'welch',
    name: 'Welch Hall',
    region: 'South Campus',
    locations: [],
    pending: [
      {
        description: "Men's bathrooms on all three floors",
        reason: 'The floor labels and individual restrooms need confirmation.',
      },
      {
        description: "Women's bathrooms on all three floors",
        reason: 'The floor labels and individual restrooms need confirmation.',
      },
    ],
    comingSoon: [],
  },
  {
    id: 'gervin',
    name: 'George Gervin GameAbove Center',
    region: 'West Campus',
    locations: [
      {
        id: 'ctc-gervin-ground-womens-202',
        floor: 'Ground floor',
        description: "Inside the women's bathroom by Section 202",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-gervin-ground-womens-214-215',
        floor: 'Ground floor',
        description: "Inside the women's bathroom by Section 214/215",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: ["Men's bathroom options — described as coming soon"],
  },
  {
    id: 'rynearson',
    name: 'Rynearson Stadium',
    region: 'West Campus',
    locations: [
      {
        id: 'ctc-rynearson-home-womens',
        floor: null,
        description: "Home side women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-rynearson-visitor-womens',
        floor: null,
        description: "Visitor side women's bathroom",
        fixture: 'dispenser',
      },
      {
        id: 'ctc-rynearson-visitor-mens',
        floor: null,
        description: "Visitor side men's bathroom",
        fixture: 'dispenser',
      },
    ],
    pending: [],
    comingSoon: [
      "Pressbox main-floor men's and women's restroom baskets — described as coming soon",
      "Pressbox second-floor (VIP floor) men's and women's restroom baskets — described as coming soon",
    ],
  },
];
export const REPORT_LOCATIONS: readonly ReportableLocation[] = LOCATION_DIRECTORY.flatMap(
  (building) =>
    building.locations.map((point) => ({
      ...point,
      buildingId: building.id,
      buildingName: building.name,
      region: building.region,
      label: `${building.name} — ${point.floor ? point.floor + ', ' : ''}${point.description} (${point.fixture === 'unspecified' ? 'supply point' : point.fixture})`,
      latitude: null,
      longitude: null,
    })),
);
export const PENDING_LOCATION_COUNT = LOCATION_DIRECTORY.reduce(
  (total, building) => total + building.pending.length,
  0,
);
