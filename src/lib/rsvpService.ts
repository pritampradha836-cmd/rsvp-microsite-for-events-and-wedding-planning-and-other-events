import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DIETARY_OPTIONS,
  EMAIL_REGEX,
  VALIDATION_LIMITS,
  type AttendanceStatus,
  type DietaryPreference,
  type EventSettings,
  type MealChoice,
  type RsvpRecord,
} from '../types/event';
import { SAMPLE_RSVPS } from '../data/eventPresets';

const ALLOWED_DIETARY_SET = new Set<string>(DIETARY_OPTIONS.map((d) => d.id));
const ALLOWED_MEALS = new Set<string>([
  'sea_bass',
  'mushroom_risotto',
  'heirloom_tart',
  'no_preference',
  'none',
]);

export interface RsvpDraftInput {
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
  tableAssignment?: string;
}

export function validateRsvpDraft(input: RsvpDraftInput): string | null {
  const name = input.guestName.trim();
  const email = input.guestEmail.trim();

  if (name.length < VALIDATION_LIMITS.guestNameMin || name.length > VALIDATION_LIMITS.guestNameMax) {
    return `Please enter a full name between ${VALIDATION_LIMITS.guestNameMin} and ${VALIDATION_LIMITS.guestNameMax} characters.`;
  }
  if (
    email.length < VALIDATION_LIMITS.guestEmailMin ||
    email.length > VALIDATION_LIMITS.guestEmailMax ||
    !EMAIL_REGEX.test(email)
  ) {
    return 'Please enter a valid email address.';
  }
  if (input.attendance === 'attending') {
    if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > VALIDATION_LIMITS.maxPartySize) {
      return `Party size must be between 1 and ${VALIDATION_LIMITS.maxPartySize} guests.`;
    }
  }
  if (input.allergyNotes.trim().length > VALIDATION_LIMITS.allergyNotesMax) {
    return `Allergy and accessibility notes must be under ${VALIDATION_LIMITS.allergyNotesMax} characters.`;
  }
  if (input.songRequest.trim().length > VALIDATION_LIMITS.songRequestMax) {
    return `Song request must be under ${VALIDATION_LIMITS.songRequestMax} characters.`;
  }
  if (input.message.trim().length > VALIDATION_LIMITS.messageMax) {
    return `Personal note must be under ${VALIDATION_LIMITS.messageMax} characters.`;
  }
  return null;
}

function sanitizeRsvpPayload(input: RsvpDraftInput, includeTableAssignment: boolean) {
  const isAttending = input.attendance === 'attending';
  const clampedPartySize = isAttending
    ? Math.max(1, Math.min(VALIDATION_LIMITS.maxPartySize, Math.floor(input.partySize)))
    : 0;

  const cleanedAdditional = isAttending
    ? input.additionalGuests
        .map((g) => g.trim().slice(0, VALIDATION_LIMITS.additionalGuestMax))
        .filter((g) => g.length > 0)
        .slice(0, Math.min(VALIDATION_LIMITS.maxAdditionalGuests, clampedPartySize - 1))
    : [];

  const cleanedDietary = isAttending
    ? Array.from(
        new Set(input.dietaryPreferences.filter((item) => ALLOWED_DIETARY_SET.has(item)))
      ).slice(0, 8) as DietaryPreference[]
    : [];

  const mealChoice: MealChoice = isAttending
    ? (ALLOWED_MEALS.has(input.mealChoice) && input.mealChoice !== 'none'
        ? input.mealChoice
        : 'no_preference')
    : 'none';

  const base = {
    guestName: input.guestName.trim().slice(0, VALIDATION_LIMITS.guestNameMax),
    guestEmail: input.guestEmail.trim().toLowerCase().slice(0, VALIDATION_LIMITS.guestEmailMax),
    attendance: input.attendance,
    partySize: clampedPartySize,
    additionalGuests: cleanedAdditional,
    mealChoice,
    dietaryPreferences: cleanedDietary,
    allergyNotes: isAttending
      ? input.allergyNotes.trim().slice(0, VALIDATION_LIMITS.allergyNotesMax)
      : '',
    songRequest: isAttending
      ? input.songRequest.trim().slice(0, VALIDATION_LIMITS.songRequestMax)
      : '',
    message: input.message.trim().slice(0, VALIDATION_LIMITS.messageMax),
  };

  if (includeTableAssignment) {
    return {
      ...base,
      tableAssignment: (input.tableAssignment ?? '')
        .trim()
        .slice(0, VALIDATION_LIMITS.tableAssignmentMax),
    };
  }

  return base;
}

function mapRsvpDoc(id: string, data: Record<string, unknown>): RsvpRecord {
  return {
    id,
    guestName: typeof data.guestName === 'string' ? data.guestName : '',
    guestEmail: typeof data.guestEmail === 'string' ? data.guestEmail : '',
    attendance: data.attendance === 'declined' ? 'declined' : 'attending',
    partySize: typeof data.partySize === 'number' ? data.partySize : 0,
    additionalGuests: Array.isArray(data.additionalGuests)
      ? data.additionalGuests.filter((g): g is string => typeof g === 'string')
      : [],
    mealChoice:
      typeof data.mealChoice === 'string' && ALLOWED_MEALS.has(data.mealChoice)
        ? (data.mealChoice as MealChoice)
        : 'no_preference',
    dietaryPreferences: Array.isArray(data.dietaryPreferences)
      ? data.dietaryPreferences.filter(
          (d): d is DietaryPreference => typeof d === 'string' && ALLOWED_DIETARY_SET.has(d)
        )
      : [],
    allergyNotes: typeof data.allergyNotes === 'string' ? data.allergyNotes : '',
    songRequest: typeof data.songRequest === 'string' ? data.songRequest : '',
    message: typeof data.message === 'string' ? data.message : '',
    tableAssignment: typeof data.tableAssignment === 'string' ? data.tableAssignment : '',
    submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : '',
    createdAt: (data.createdAt as RsvpRecord['createdAt']) ?? null,
    updatedAt: (data.updatedAt as RsvpRecord['updatedAt']) ?? null,
  };
}

export async function createOrUpdateGuestRsvp(
  uid: string,
  input: RsvpDraftInput,
  existingRsvpId: string | null,
  isAdminAction = false
): Promise<string> {
  const validationError = validateRsvpDraft(input);
  if (validationError) {
    throw new Error(validationError);
  }

  if (existingRsvpId) {
    const path = `rsvps/${existingRsvpId}`;
    try {
      const sanitized = sanitizeRsvpPayload(input, isAdminAction);
      await updateDoc(doc(db, 'rsvps', existingRsvpId), {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
      return existingRsvpId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const safePrefix = isAdminAction ? 'host_entry' : 'guest';
    const newId = `${safePrefix}_${uid.slice(0, 10)}_${Date.now().toString(36)}`;
    const path = `rsvps/${newId}`;
    try {
      const sanitized = sanitizeRsvpPayload(input, false);
      const tableAssignment = isAdminAction
        ? (input.tableAssignment ?? '').trim().slice(0, VALIDATION_LIMITS.tableAssignmentMax)
        : '';
      await setDoc(doc(db, 'rsvps', newId), {
        ...sanitized,
        tableAssignment,
        submittedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return newId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function updateRsvpTableAssignment(
  rsvpId: string,
  tableAssignment: string
): Promise<void> {
  const path = `rsvps/${rsvpId}`;
  try {
    await updateDoc(doc(db, 'rsvps', rsvpId), {
      tableAssignment: tableAssignment.trim().slice(0, VALIDATION_LIMITS.tableAssignmentMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRsvpRecord(rsvpId: string): Promise<void> {
  const path = `rsvps/${rsvpId}`;
  try {
    await deleteDoc(doc(db, 'rsvps', rsvpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadSampleRsvpsForHost(hostUid: string): Promise<number> {
  let createdCount = 0;
  for (const sample of SAMPLE_RSVPS) {
    const path = `rsvps/${sample.id}`;
    try {
      const ref = doc(db, 'rsvps', sample.id);
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        await setDoc(ref, {
          guestName: sample.guestName,
          guestEmail: sample.guestEmail,
          attendance: sample.attendance,
          partySize: sample.partySize,
          additionalGuests: sample.additionalGuests,
          mealChoice: sample.mealChoice,
          dietaryPreferences: sample.dietaryPreferences,
          allergyNotes: sample.allergyNotes,
          songRequest: sample.songRequest,
          message: sample.message,
          tableAssignment: sample.tableAssignment,
          submittedByUid: hostUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
  return createdCount;
}

export function subscribeHostRsvps(
  onData: (records: RsvpRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'rsvps';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) =>
        mapRsvpDoc(d.id, d.data() as Record<string, unknown>)
      );
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeUserRsvp(
  uid: string,
  onData: (records: RsvpRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'rsvps';
  const q = query(
    collection(db, path),
    where('submittedByUid', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs
        .map((d) => mapRsvpDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const aTime = a.updatedAt?.toMillis() ?? 0;
          const bTime = b.updatedAt?.toMillis() ?? 0;
          return bTime - aTime;
        });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchEventSettings(): Promise<EventSettings | null> {
  const path = 'event_settings/primary';
  try {
    const snap = await getDoc(doc(db, 'event_settings', 'primary'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (
      typeof data.title !== 'string' ||
      typeof data.dateIso !== 'string' ||
      typeof data.venueName !== 'string'
    ) {
      return null;
    }
    return {
      eventType:
        data.eventType === 'milestone' || data.eventType === 'meetup'
          ? data.eventType
          : 'wedding',
      title: data.title,
      subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
      dateIso: data.dateIso,
      venueName: data.venueName,
      venueAddress: typeof data.venueAddress === 'string' ? data.venueAddress : '',
      dressCode: typeof data.dressCode === 'string' ? data.dressCode : '',
      rsvpDeadline: typeof data.rsvpDeadline === 'string' ? data.rsvpDeadline : '',
      capacity: typeof data.capacity === 'number' ? data.capacity : 100,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveEventSettings(
  hostUid: string,
  settings: EventSettings
): Promise<void> {
  const path = 'event_settings/primary';
  const clampedCapacity = Math.max(
    VALIDATION_LIMITS.minCapacity,
    Math.min(VALIDATION_LIMITS.maxCapacity, Math.floor(settings.capacity))
  );
  try {
    await setDoc(doc(db, 'event_settings', 'primary'), {
      eventType: settings.eventType,
      title: settings.title.trim().slice(0, VALIDATION_LIMITS.eventTitleMax),
      subtitle: settings.subtitle.trim().slice(0, VALIDATION_LIMITS.eventSubtitleMax),
      dateIso: settings.dateIso.trim().slice(0, 40),
      venueName: settings.venueName.trim().slice(0, VALIDATION_LIMITS.venueNameMax),
      venueAddress: settings.venueAddress.trim().slice(0, VALIDATION_LIMITS.venueAddressMax),
      dressCode: settings.dressCode.trim().slice(0, VALIDATION_LIMITS.dressCodeMax),
      rsvpDeadline: settings.rsvpDeadline.trim().slice(0, VALIDATION_LIMITS.rsvpDeadlineMax),
      capacity: clampedCapacity,
      updatedByUid: hostUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}
