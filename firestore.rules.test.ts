/**
 * Phase 0 Security Rules Verification Specification & Dirty Dozen Payload Suite.
 * Designed to verify firestore.rules against all 12 adversarial payloads.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

const VALID_BASE_RSVP = {
  guestName: 'Elena Vance',
  guestEmail: 'elena@example.com',
  attendance: 'attending',
  partySize: 2,
  additionalGuests: ['Marcus Vance'],
  mealChoice: 'sea_bass',
  dietaryPreferences: ['gluten_free'],
  allergyNotes: 'No peanuts',
  songRequest: 'Harvest Moon',
  message: 'Cannot wait to celebrate with you both.',
  tableAssignment: '',
  submittedByUid: 'guest_a',
  createdAt: '__SERVER_TIMESTAMP__',
  updatedAt: '__SERVER_TIMESTAMP__',
};

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated RSVP Create',
    operation: 'create',
    path: '/rsvps/rsvp_anon',
    auth: null,
    payload: VALID_BASE_RSVP,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    operation: 'list',
    path: '/rsvps',
    auth: { uid: 'attacker_1', email: 'Pritampradhan936@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/rsvps/rsvp_shadow',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, isVip: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/rsvps/rsvp_spoof',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, submittedByUid: 'guest_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Cross-Guest Read',
    operation: 'get',
    path: '/rsvps/rsvp_of_guest_b',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Guest Table Assignment Tampering',
    operation: 'update',
    path: '/rsvps/rsvp_of_guest_a',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, tableAssignment: 'Head Table' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable createdAt Overwrite',
    operation: 'update',
    path: '/rsvps/rsvp_of_guest_a',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client Backdated Timestamp on Create',
    operation: 'create',
    path: '/rsvps/rsvp_backdate',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/rsvps/bad..id$with!chars',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: VALID_BASE_RSVP,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Dietary Allowlist & Array Overflow',
    operation: 'create',
    path: '/rsvps/rsvp_array_poison',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: {
      ...VALID_BASE_RSVP,
      dietaryPreferences: ['vegetarian', 'unknown_diet_payload'],
      additionalGuests: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Update (Invalid Party Size)',
    operation: 'update',
    path: '/rsvps/rsvp_of_guest_a',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { ...VALID_BASE_RSVP, attendance: 'declined', partySize: 4 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin & Event Config Hijack',
    operation: 'create',
    path: '/admins/guest_a',
    auth: { uid: 'guest_a', email: 'elena@example.com', email_verified: true },
    payload: { email: 'elena@example.com', role: 'host' },
    expected: 'PERMISSION_DENIED',
  },
];
