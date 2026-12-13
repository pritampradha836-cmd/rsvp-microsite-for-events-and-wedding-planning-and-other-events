import { Check, Minus, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { EVENT_IMAGES } from '../data/eventPresets';
import {
  createOrUpdateGuestRsvp,
  deleteRsvpRecord,
  validateRsvpDraft,
  type RsvpDraftInput,
} from '../lib/rsvpService';
import {
  DIETARY_OPTIONS,
  MEAL_OPTIONS,
  VALIDATION_LIMITS,
  type AttendanceStatus,
  type DietaryPreference,
  type EventSettings,
  type MealChoice,
  type RsvpRecord,
} from '../types/event';
import { EventImage } from './EventImage';

interface RsvpSectionProps {
  settings: EventSettings;
  diningCaption: string;
  user: User | null;
  authReady: boolean;
  existingRsvp: RsvpRecord | null;
  onSignIn: () => Promise<User | null>;
  onOpenHostSummary: () => void;
  isHost: boolean;
}

export function RsvpSection({
  settings,
  diningCaption,
  user,
  authReady,
  existingRsvp,
  onSignIn,
  onOpenHostSummary,
  isHost,
}: RsvpSectionProps) {
  const [attendance, setAttendance] = useState<AttendanceStatus>('attending');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [additionalGuests, setAdditionalGuests] = useState<string[]>([]);
  const [mealChoice, setMealChoice] = useState<MealChoice>('sea_bass');
  const [dietaryPreferences, setDietaryPreferences] = useState<DietaryPreference[]>([]);
  const [allergyNotes, setAllergyNotes] = useState('');
  const [songRequest, setSongRequest] = useState('');
  const [message, setMessage] = useState('');

  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Sync user profile defaults when signing in fresh (only if inputs are empty)
  useEffect(() => {
    if (user && !existingRsvp) {
      setGuestName((prev) => (prev.trim() ? prev : user.displayName ?? ''));
      setGuestEmail((prev) => (prev.trim() ? prev : user.email ?? ''));
    }
  }, [user, existingRsvp]);

  // Populate form when editing an existing RSVP
  const populateFromExisting = (record: RsvpRecord) => {
    setAttendance(record.attendance);
    setGuestName(record.guestName);
    setGuestEmail(record.guestEmail);
    setPartySize(record.attendance === 'attending' ? Math.max(1, record.partySize) : 1);
    const needed = Math.max(0, record.partySize - 1);
    const padded = Array.from({ length: needed }, (_, i) => record.additionalGuests[i] ?? '');
    setAdditionalGuests(padded);
    setMealChoice(record.mealChoice === 'none' ? 'sea_bass' : record.mealChoice);
    setDietaryPreferences(record.dietaryPreferences);
    setAllergyNotes(record.allergyNotes);
    setSongRequest(record.songRequest);
    setMessage(record.message);
  };

  const handlePartySizeChange = (nextSize: number) => {
    const clamped = Math.max(1, Math.min(VALIDATION_LIMITS.maxPartySize, nextSize));
    setPartySize(clamped);
    setAdditionalGuests((prev) => {
      const targetLen = clamped - 1;
      if (targetLen <= 0) return [];
      return Array.from({ length: targetLen }, (_, idx) => prev[idx] ?? '');
    });
  };

  const toggleDietary = (item: DietaryPreference) => {
    setDietaryPreferences((prev) =>
      prev.includes(item) ? prev.filter((d) => d !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const draft: RsvpDraftInput = {
      guestName,
      guestEmail,
      attendance,
      partySize: attendance === 'attending' ? partySize : 0,
      additionalGuests: attendance === 'attending' ? additionalGuests : [],
      mealChoice: attendance === 'attending' ? mealChoice : 'none',
      dietaryPreferences: attendance === 'attending' ? dietaryPreferences : [],
      allergyNotes: attendance === 'attending' ? allergyNotes : '',
      songRequest: attendance === 'attending' ? songRequest : '',
      message,
    };

    const validationError = validateRsvpDraft(draft);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onSignIn();
        if (!activeUser) {
          setErrorMsg('Sign-in was cancelled. Please sign in with Google to save your RSVP.');
          setSubmitting(false);
          return;
        }
      }

      const targetId = isEditingExisting && existingRsvp ? existingRsvp.id : null;
      await createOrUpdateGuestRsvp(activeUser.uid, draft, targetId, false);
      setIsEditingExisting(false);
      setSuccessMsg(
        attendance === 'attending'
          ? 'Your RSVP is confirmed. We look forward to celebrating with you.'
          : 'Your response has been recorded. Thank you for letting us know.'
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Unable to save RSVP.';
      if (text.includes('popup-closed-by-user')) {
        setErrorMsg('Google sign-in popup was closed before completing. Please try again.');
      } else {
        setErrorMsg('We could not save your response right now. Please check your entries and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!existingRsvp) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await deleteRsvpRecord(existingRsvp.id);
      setConfirmWithdraw(false);
      setIsEditingExisting(false);
      setSuccessMsg('Your previous RSVP has been removed.');
    } catch {
      setErrorMsg('Unable to remove your RSVP right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const showReceiptView = Boolean(existingRsvp && !isEditingExisting);

  return (
    <section id="rsvp" className="py-20 lg:py-28 border-b border-[#E2E4DF]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Left editorial column */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <p className="text-xs text-[#5B6059] mb-2">03. Kindly Reply</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#161816] tracking-tight mb-4">
              Reserve Your Place
            </h2>
            <p className="text-sm text-[#5B6059] leading-relaxed mb-6 max-w-prose">
              Please respond by <span className="text-[#161816] font-medium">{settings.rsvpDeadline}</span>{' '}
              so our culinary team can prepare for your party size, entrée selection, and any dietary
              or allergy requirements.
            </p>

            <EventImage
              src={EVENT_IMAGES.dining}
              alt="Botanical dinner table place setting"
              caption={diningCaption}
              aspectClass="aspect-[4/3]"
              fallbackTitle="Seasonal Dining Service"
              className="mb-8"
            />

            <div className="border-t border-[#E2E4DF] pt-5 flex flex-col gap-2 text-xs text-[#5B6059]">
              <p>
                Signed-in guests may revisit this page anytime to adjust party size or dietary notes.
              </p>
              {isHost && (
                <button
                  type="button"
                  onClick={onOpenHostSummary}
                  className="self-start text-[#1B3B2B] font-medium underline underline-offset-4 hover:text-[#132A1E] cursor-pointer mt-1"
                >
                  Open Live Host Summary →
                </button>
              )}
            </div>
          </div>

          {/* Right RSVP Form / Confirmation Receipt */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-[#E2E4DF] p-6 sm:p-10">
              {successMsg && (
                <div
                  role="status"
                  className="mb-8 border border-[#1B3B2B]/30 bg-[#1B3B2B]/5 px-5 py-4 text-sm text-[#161816]"
                >
                  <p className="font-medium text-[#1B3B2B] mb-0.5">Response Saved</p>
                  <p className="text-xs text-[#5B6059]">{successMsg}</p>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-8 border border-[#991B1B]/30 bg-[#FEF2F2] px-5 py-4 text-sm text-[#991B1B]"
                >
                  <p className="font-medium mb-0.5">Please check your response</p>
                  <p className="text-xs">{errorMsg}</p>
                </div>
              )}

              {showReceiptView && existingRsvp ? (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-[#E2E4DF]">
                    <div>
                      <p className="text-xs text-[#5B6059] mb-1">Recorded Response</p>
                      <h3 className="font-serif text-3xl text-[#161816]">
                        {existingRsvp.guestName}
                      </h3>
                    </div>
                    <p className="text-xs font-medium text-[#1B3B2B]">
                      {existingRsvp.attendance === 'attending'
                        ? `Attending · Party of ${existingRsvp.partySize}`
                        : 'Regretfully Declined'}
                    </p>
                  </div>

                  <dl className="divide-y divide-[#E2E4DF] text-sm my-6">
                    <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <dt className="text-xs text-[#5B6059]">Contact Email</dt>
                      <dd className="sm:col-span-2 text-[#161816]">{existingRsvp.guestEmail}</dd>
                    </div>

                    {existingRsvp.attendance === 'attending' && (
                      <>
                        {existingRsvp.additionalGuests.length > 0 && (
                          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <dt className="text-xs text-[#5B6059]">Additional Guests</dt>
                            <dd className="sm:col-span-2 text-[#161816]">
                              {existingRsvp.additionalGuests.join(', ')}
                            </dd>
                          </div>
                        )}
                        <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <dt className="text-xs text-[#5B6059]">Entrée Selection</dt>
                          <dd className="sm:col-span-2 text-[#161816]">
                            {MEAL_OPTIONS.find((m) => m.id === existingRsvp.mealChoice)?.label ??
                              'Chef Selection'}
                          </dd>
                        </div>
                        <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <dt className="text-xs text-[#5B6059]">Dietary Preferences</dt>
                          <dd className="sm:col-span-2 text-[#161816]">
                            {existingRsvp.dietaryPreferences.length > 0
                              ? existingRsvp.dietaryPreferences
                                  .map(
                                    (id) =>
                                      DIETARY_OPTIONS.find((opt) => opt.id === id)?.label ?? id
                                  )
                                  .join(' · ')
                              : 'None specified'}
                          </dd>
                        </div>
                        {existingRsvp.allergyNotes && (
                          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <dt className="text-xs text-[#5B6059]">Allergy &amp; Access Notes</dt>
                            <dd className="sm:col-span-2 text-[#161816]">
                              {existingRsvp.allergyNotes}
                            </dd>
                          </div>
                        )}
                        {existingRsvp.songRequest && (
                          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <dt className="text-xs text-[#5B6059]">Song Request</dt>
                            <dd className="sm:col-span-2 text-[#161816]">
                              {existingRsvp.songRequest}
                            </dd>
                          </div>
                        )}
                      </>
                    )}

                    {existingRsvp.message && (
                      <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <dt className="text-xs text-[#5B6059]">Note to Hosts</dt>
                        <dd className="sm:col-span-2 text-[#5B6059] italic font-serif text-base">
                          “{existingRsvp.message}”
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E4DF]">
                    <button
                      type="button"
                      onClick={() => {
                        populateFromExisting(existingRsvp);
                        setIsEditingExisting(true);
                        setSuccessMsg(null);
                      }}
                      className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors cursor-pointer"
                    >
                      Edit Response
                    </button>

                    {!confirmWithdraw ? (
                      <button
                        type="button"
                        onClick={() => setConfirmWithdraw(true)}
                        className="text-xs text-[#5B6059] hover:text-[#991B1B] underline underline-offset-4 cursor-pointer py-2"
                      >
                        Withdraw RSVP
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-[#5B6059]">Remove your RSVP?</span>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleWithdraw}
                          className="font-medium text-[#991B1B] underline underline-offset-4 cursor-pointer"
                        >
                          Yes, Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWithdraw(false)}
                          className="text-[#5B6059] hover:text-[#161816] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E4DF]">
                    <div>
                      <h3 className="font-serif text-2xl text-[#161816]">
                        {isEditingExisting ? 'Update Your RSVP' : 'Guest Response Form'}
                      </h3>
                      {!user && authReady && (
                        <p className="text-xs text-[#5B6059] mt-1">
                          Already submitted?{' '}
                          <button
                            type="button"
                            onClick={() => void onSignIn()}
                            className="text-[#1B3B2B] font-medium underline underline-offset-4 cursor-pointer"
                          >
                            Sign in with Google
                          </button>{' '}
                          to view or edit.
                        </p>
                      )}
                    </div>
                    {isEditingExisting && (
                      <button
                        type="button"
                        onClick={() => setIsEditingExisting(false)}
                        className="text-xs text-[#5B6059] hover:text-[#161816] underline underline-offset-4 cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  {/* Attendance Toggle */}
                  <div>
                    <label className="block text-xs font-medium text-[#5B6059] mb-3">
                      Will you be joining us?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        aria-pressed={attendance === 'attending'}
                        onClick={() => setAttendance('attending')}
                        className={`px-5 py-3.5 text-left border transition-colors cursor-pointer ${
                          attendance === 'attending'
                            ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                            : 'bg-[#F9F9F8] text-[#161816] border-[#E2E4DF] hover:border-[#1B3B2B]/50'
                        }`}
                      >
                        <span className="block text-sm font-medium">Joyfully Attending</span>
                        <span
                          className={`block text-xs mt-0.5 ${
                            attendance === 'attending' ? 'text-white/80' : 'text-[#5B6059]'
                          }`}
                        >
                          Confirming seats &amp; dining preferences
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={attendance === 'declined'}
                        onClick={() => setAttendance('declined')}
                        className={`px-5 py-3.5 text-left border transition-colors cursor-pointer ${
                          attendance === 'declined'
                            ? 'bg-[#161816] text-white border-[#161816]'
                            : 'bg-[#F9F9F8] text-[#161816] border-[#E2E4DF] hover:border-[#161816]/40'
                        }`}
                      >
                        <span className="block text-sm font-medium">Regretfully Declining</span>
                        <span
                          className={`block text-xs mt-0.5 ${
                            attendance === 'declined' ? 'text-white/80' : 'text-[#5B6059]'
                          }`}
                        >
                          Celebrating from afar
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Primary Guest Name & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="rsvp-name"
                        className="block text-xs font-medium text-[#5B6059] mb-2"
                      >
                        Full Name *
                      </label>
                      <input
                        id="rsvp-name"
                        type="text"
                        required
                        minLength={VALIDATION_LIMITS.guestNameMin}
                        maxLength={VALIDATION_LIMITS.guestNameMax}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="e.g. Clara Lindqvist"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F9F9F8] border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B] focus:bg-white transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rsvp-email"
                        className="block text-xs font-medium text-[#5B6059] mb-2"
                      >
                        Email Address *
                      </label>
                      <input
                        id="rsvp-email"
                        type="email"
                        required
                        maxLength={VALIDATION_LIMITS.guestEmailMax}
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F9F9F8] border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  {/* Attending-only fields: Party size, Additional guests, Entrée, Dietary */}
                  {attendance === 'attending' && (
                    <>
                      {/* Party Size */}
                      <div className="pt-2 border-t border-[#E2E4DF]">
                        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                          <div>
                            <label className="block text-xs font-medium text-[#5B6059]">
                              Total Party Size
                            </label>
                            <p className="text-xs text-[#5B6059]/80 mt-0.5">
                              Include yourself and any invited companions (up to{' '}
                              {VALIDATION_LIMITS.maxPartySize}).
                            </p>
                          </div>

                          <div className="inline-flex items-center border border-[#E2E4DF] bg-[#F9F9F8]">
                            <button
                              type="button"
                              aria-label="Decrease party size"
                              disabled={partySize <= 1}
                              onClick={() => handlePartySizeChange(partySize - 1)}
                              className="w-10 h-10 inline-flex items-center justify-center text-[#161816] hover:bg-[#ECEEE9] disabled:opacity-40 cursor-pointer transition-colors"
                            >
                              <Minus className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <span className="w-12 text-center font-mono text-sm font-medium text-[#161816] tabular-nums">
                              {partySize}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase party size"
                              disabled={partySize >= VALIDATION_LIMITS.maxPartySize}
                              onClick={() => handlePartySizeChange(partySize + 1)}
                              className="w-10 h-10 inline-flex items-center justify-center text-[#161816] hover:bg-[#ECEEE9] disabled:opacity-40 cursor-pointer transition-colors"
                            >
                              <Plus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {additionalGuests.length > 0 && (
                          <div className="space-y-3 mt-4 bg-[#F9F9F8] border border-[#E2E4DF] p-4">
                            <p className="text-xs font-medium text-[#5B6059]">
                              Additional Guest Names
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {additionalGuests.map((name, idx) => (
                                <input
                                  key={idx}
                                  type="text"
                                  maxLength={VALIDATION_LIMITS.additionalGuestMax}
                                  value={name}
                                  onChange={(e) => {
                                    const next = [...additionalGuests];
                                    next[idx] = e.target.value;
                                    setAdditionalGuests(next);
                                  }}
                                  placeholder={`Guest ${idx + 2} full name`}
                                  aria-label={`Guest ${idx + 2} full name`}
                                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B]"
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Entrée Selection */}
                      <div className="pt-2 border-t border-[#E2E4DF]">
                        <label className="block text-xs font-medium text-[#5B6059] mb-3">
                          Primary Entrée Preference
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {MEAL_OPTIONS.map((option) => {
                            const selected = mealChoice === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setMealChoice(option.id)}
                                className={`p-4 text-left border transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#1B3B2B] bg-[#1B3B2B]/[0.04]'
                                    : 'border-[#E2E4DF] bg-[#F9F9F8] hover:border-[#1B3B2B]/40'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-sm font-medium text-[#161816]">
                                    {option.label}
                                  </span>
                                  {selected && (
                                    <Check
                                      className="w-4 h-4 text-[#1B3B2B] shrink-0 mt-0.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <p className="text-xs text-[#5B6059] mt-1 leading-relaxed">
                                  {option.description}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Dietary Preferences */}
                      <div className="pt-2 border-t border-[#E2E4DF]">
                        <label className="block text-xs font-medium text-[#5B6059] mb-1">
                          Dietary Preferences &amp; Restrictions
                        </label>
                        <p className="text-xs text-[#5B6059]/80 mb-3">
                          Select all that apply for anyone in your party.
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {DIETARY_OPTIONS.map((opt) => {
                            const active = dietaryPreferences.includes(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleDietary(opt.id)}
                                className={`px-3 py-2.5 text-xs font-medium border flex items-center justify-between gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                                  active
                                    ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                                    : 'bg-[#F9F9F8] text-[#161816] border-[#E2E4DF] hover:border-[#1B3B2B]/50'
                                }`}
                              >
                                <span className="truncate">{opt.label}</span>
                                {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="rsvp-allergies"
                              className="text-xs font-medium text-[#5B6059]"
                            >
                              Specific Allergies or Accessibility Notes
                            </label>
                            <span className="text-[11px] font-mono text-[#5B6059] tabular-nums">
                              {allergyNotes.length}/{VALIDATION_LIMITS.allergyNotesMax}
                            </span>
                          </div>
                          <textarea
                            id="rsvp-allergies"
                            rows={2}
                            maxLength={VALIDATION_LIMITS.allergyNotesMax}
                            value={allergyNotes}
                            onChange={(e) => setAllergyNotes(e.target.value)}
                            placeholder="Severe allergies, high-chair request, step-free seating, or zero-proof pairings"
                            className="w-full px-3.5 py-2.5 text-sm bg-[#F9F9F8] border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B] focus:bg-white transition-colors resize-y"
                          />
                        </div>
                      </div>

                      {/* Song Request */}
                      <div>
                        <label
                          htmlFor="rsvp-song"
                          className="block text-xs font-medium text-[#5B6059] mb-2"
                        >
                          Optional Song Request
                        </label>
                        <input
                          id="rsvp-song"
                          type="text"
                          maxLength={VALIDATION_LIMITS.songRequestMax}
                          value={songRequest}
                          onChange={(e) => setSongRequest(e.target.value)}
                          placeholder="Track title & artist for the vinyl set"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#F9F9F8] border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B] focus:bg-white transition-colors"
                        />
                      </div>
                    </>
                  )}

                  {/* Personal Note */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="rsvp-note" className="text-xs font-medium text-[#5B6059]">
                        Note to the Hosts (Optional)
                      </label>
                      <span className="text-[11px] font-mono text-[#5B6059] tabular-nums">
                        {message.length}/{VALIDATION_LIMITS.messageMax}
                      </span>
                    </div>
                    <textarea
                      id="rsvp-note"
                      rows={3}
                      maxLength={VALIDATION_LIMITS.messageMax}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share a warm note or travel update..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F9F9F8] border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B] focus:bg-white transition-colors resize-y"
                    />
                  </div>

                  {/* Submit Action */}
                  <div className="pt-4 border-t border-[#E2E4DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-xs text-[#5B6059] max-w-xs">
                      {user
                        ? `Submitting as ${user.email}`
                        : 'Google sign-in verifies your email so only you and the host can view your response.'}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-7 py-3 text-sm font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B]"
                    >
                      {submitting
                        ? 'Saving Response...'
                        : isEditingExisting
                          ? 'Save Updated RSVP'
                          : user
                            ? 'Confirm RSVP'
                            : 'Sign in & Confirm RSVP'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
