import type { Timestamp } from 'firebase/firestore';

export type EventType = 'wedding' | 'milestone' | 'meetup';
export type AttendanceStatus = 'attending' | 'declined';
export type MealChoice =
  | 'sea_bass'
  | 'mushroom_risotto'
  | 'heirloom_tart'
  | 'no_preference'
  | 'none';

export type DietaryPreference =
  | 'vegetarian'
  | 'vegan'
  | 'gluten_free'
  | 'dairy_free'
  | 'nut_free'
  | 'halal'
  | 'kosher'
  | 'shellfish_free';

// Verbatim constraints synchronized with firebase-blueprint.json and firestore.rules
export const VALIDATION_LIMITS = {
  guestNameMin: 2,
  guestNameMax: 100,
  guestEmailMin: 5,
  guestEmailMax: 160,
  additionalGuestMax: 80,
  maxAdditionalGuests: 5,
  maxPartySize: 6,
  allergyNotesMax: 400,
  songRequestMax: 120,
  messageMax: 500,
  tableAssignmentMax: 40,
  eventTitleMin: 2,
  eventTitleMax: 100,
  eventSubtitleMax: 180,
  venueNameMin: 2,
  venueNameMax: 120,
  venueAddressMin: 5,
  venueAddressMax: 200,
  dressCodeMax: 100,
  rsvpDeadlineMax: 60,
  minCapacity: 10,
  maxCapacity: 2000,
} as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DIETARY_OPTIONS: { id: DietaryPreference; label: string }[] = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten_free', label: 'Gluten-Free' },
  { id: 'dairy_free', label: 'Dairy-Free' },
  { id: 'nut_free', label: 'Nut-Free' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
  { id: 'shellfish_free', label: 'Shellfish-Free' },
];

export const MEAL_OPTIONS: {
  id: Exclude<MealChoice, 'none'>;
  label: string;
  description: string;
}[] = [
  {
    id: 'sea_bass',
    label: 'Herb-Roasted Sea Bass',
    description: 'Fennel purée, charred Meyer lemon, and saffron olive oil',
  },
  {
    id: 'mushroom_risotto',
    label: 'Wild Chanterelle Risotto',
    description: 'Aged Parmigiano-Reggiano, thyme oil, and toasted pine nuts (Vegetarian)',
  },
  {
    id: 'heirloom_tart',
    label: 'Charred Heirloom Vegetable Tart',
    description: 'Roasted summer squash, cashew herb ricotta, and basil reduction (Vegan)',
  },
  {
    id: 'no_preference',
    label: 'Chef Selection',
    description: 'No strong preference; seasonal kitchen pairing',
  },
];

export interface RsvpRecord {
  id: string;
  guestName: string;
  guestEmail: string;
  attendance: AttendanceStatus;
  partySize: number;
  additionalGuests: string[];
  mealChoice: MealChoice;
  dietaryPreferences: DietaryPreference[];
  allergyNotes: string;
  songRequest: string;
  message: string;
  tableAssignment: string;
  submittedByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface EventSettings {
  eventType: EventType;
  title: string;
  subtitle: string;
  dateIso: string;
  venueName: string;
  venueAddress: string;
  dressCode: string;
  rsvpDeadline: string;
  capacity: number;
}

export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  location: string;
  segment: 'arrival' | 'main' | 'evening';
  description: string;
}

export interface VenueLogistics {
  region: string;
  coordinatesLabel: string;
  mapsQuery: string;
  parking: string;
  transit: string;
  accessibility: string;
  accommodations: {
    name: string;
    distance: string;
    note: string;
  }[];
}

export interface EventPreset {
  settings: EventSettings;
  eyebrow: string;
  hostNames: string;
  heroCaption: string;
  venueCaption: string;
  diningCaption: string;
  schedule: ScheduleItem[];
  logistics: VenueLogistics;
}
