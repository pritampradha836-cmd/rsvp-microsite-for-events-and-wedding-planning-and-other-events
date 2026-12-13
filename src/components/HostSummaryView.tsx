import {
  Check,
  Download,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { EVENT_PRESETS } from '../data/eventPresets';
import {
  createOrUpdateGuestRsvp,
  deleteRsvpRecord,
  loadSampleRsvpsForHost,
  saveEventSettings,
  updateRsvpTableAssignment,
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
  type EventType,
  type MealChoice,
  type RsvpRecord,
} from '../types/event';

interface HostSummaryViewProps {
  user: User | null;
  authReady: boolean;
  isHost: boolean;
  rsvps: RsvpRecord[];
  loadingRsvps: boolean;
  rsvpError: string | null;
  userOwnRsvp: RsvpRecord | null;
  settings: EventSettings;
  onSettingsUpdated: (next: EventSettings) => void;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onReturnToInvite: (sectionId?: string) => void;
}

type RosterFilter = 'all' | 'attending' | 'declined' | 'dietary';

function escapeCsv(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function HostSummaryView({
  user,
  authReady,
  isHost,
  rsvps,
  loadingRsvps,
  rsvpError,
  userOwnRsvp,
  settings,
  onSettingsUpdated,
  onSignIn,
  onSignOut,
  onReturnToInvite,
}: HostSummaryViewProps) {
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [tableDraft, setTableDraft] = useState('');
  const [savedTableId, setSavedTableId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Modals: Add Manual Guest & Customize Event Settings
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Manual guest form state
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualAttendance, setManualAttendance] = useState<AttendanceStatus>('attending');
  const [manualPartySize, setManualPartySize] = useState(2);
  const [manualMeal, setManualMeal] = useState<MealChoice>('sea_bass');
  const [manualDietary, setManualDietary] = useState<DietaryPreference[]>([]);
  const [manualAllergy, setManualAllergy] = useState('');
  const [manualTable, setManualTable] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  // Event settings form state
  const [settingsDraft, setSettingsDraft] = useState<EventSettings>(settings);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const openSettingsModal = () => {
    setSettingsDraft(settings);
    setShowSettingsModal(true);
  };

  // Live aggregations
  const summary = useMemo(() => {
    const attending = rsvps.filter((r) => r.attendance === 'attending');
    const declined = rsvps.filter((r) => r.attendance === 'declined');
    const confirmedHeadcount = attending.reduce((sum, r) => sum + r.partySize, 0);
    const avgPartySize =
      attending.length > 0 ? (confirmedHeadcount / attending.length).toFixed(1) : '0.0';

    const mealCounts: Record<string, number> = {
      sea_bass: 0,
      mushroom_risotto: 0,
      heirloom_tart: 0,
      no_preference: 0,
    };
    const dietaryCounts: Record<string, { parties: number; guests: number }> = {};
    for (const opt of DIETARY_OPTIONS) {
      dietaryCounts[opt.id] = { parties: 0, guests: 0 };
    }

    let dietaryFlaggedParties = 0;
    const allergyWatchlist: RsvpRecord[] = [];
    const songQueue: { guestName: string; song: string }[] = [];

    for (const r of attending) {
      if (mealCounts[r.mealChoice] !== undefined) {
        mealCounts[r.mealChoice] += r.partySize;
      }
      if (r.dietaryPreferences.length > 0 || r.allergyNotes.trim().length > 0) {
        dietaryFlaggedParties += 1;
      }
      for (const pref of r.dietaryPreferences) {
        if (dietaryCounts[pref]) {
          dietaryCounts[pref].parties += 1;
          dietaryCounts[pref].guests += r.partySize;
        }
      }
      if (r.allergyNotes.trim().length > 0) {
        allergyWatchlist.push(r);
      }
      if (r.songRequest.trim().length > 0) {
        songQueue.push({ guestName: r.guestName, song: r.songRequest.trim() });
      }
    }

    const capacityPct = Math.min(
      100,
      settings.capacity > 0 ? Math.round((confirmedHeadcount / settings.capacity) * 100) : 0
    );

    return {
      attendingCount: attending.length,
      declinedCount: declined.length,
      confirmedHeadcount,
      avgPartySize,
      capacityPct,
      mealCounts,
      dietaryCounts,
      dietaryFlaggedParties,
      allergyWatchlist,
      songQueue,
    };
  }, [rsvps, settings.capacity]);

  const filteredRsvps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rsvps.filter((r) => {
      if (filter === 'attending' && r.attendance !== 'attending') return false;
      if (filter === 'declined' && r.attendance !== 'declined') return false;
      if (
        filter === 'dietary' &&
        !(r.dietaryPreferences.length > 0 || r.allergyNotes.trim().length > 0)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.guestName.toLowerCase().includes(q) ||
        r.guestEmail.toLowerCase().includes(q) ||
        r.additionalGuests.some((g) => g.toLowerCase().includes(q)) ||
        r.allergyNotes.toLowerCase().includes(q) ||
        r.tableAssignment.toLowerCase().includes(q)
      );
    });
  }, [rsvps, filter, searchQuery]);

  const handleLoadSamples = async () => {
    if (!user) return;
    setBusyAction(true);
    setActionNotice(null);
    try {
      const added = await loadSampleRsvpsForHost(user.uid);
      setActionNotice(
        added > 0
          ? `Added ${added} sample guest responses to your live Firestore roster.`
          : 'All sample guest responses are already loaded in your roster.'
      );
    } catch {
      setActionNotice('Unable to load sample guest list right now.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Guest Name',
      'Email',
      'Attendance',
      'Party Size',
      'Additional Guests',
      'Entree Choice',
      'Dietary Preferences',
      'Allergy & Access Notes',
      'Song Request',
      'Table Assignment',
      'Note',
    ];
    const rows = rsvps.map((r) => [
      r.guestName,
      r.guestEmail,
      r.attendance,
      r.partySize,
      r.additionalGuests.join('; '),
      MEAL_OPTIONS.find((m) => m.id === r.mealChoice)?.label ?? r.mealChoice,
      r.dietaryPreferences
        .map((d) => DIETARY_OPTIONS.find((opt) => opt.id === d)?.label ?? d)
        .join('; '),
      r.allergyNotes,
      r.songRequest,
      r.tableAssignment,
      r.message,
    ]);
    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) => row.map(escapeCsv).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${settings.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-rsvps.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveTable = async (rsvpId: string) => {
    try {
      await updateRsvpTableAssignment(rsvpId, tableDraft);
      setEditingTableId(null);
      setSavedTableId(rsvpId);
      window.setTimeout(() => setSavedTableId(null), 1600);
    } catch {
      setActionNotice('Unable to update table assignment.');
    }
  };

  const handleDelete = async (rsvpId: string) => {
    setBusyAction(true);
    try {
      await deleteRsvpRecord(rsvpId);
      setConfirmDeleteId(null);
      setActionNotice('Guest response removed from roster.');
    } catch {
      setActionNotice('Unable to remove guest response.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setManualError(null);

    const draft: RsvpDraftInput = {
      guestName: manualName,
      guestEmail: manualEmail,
      attendance: manualAttendance,
      partySize: manualAttendance === 'attending' ? manualPartySize : 0,
      additionalGuests: [],
      mealChoice: manualAttendance === 'attending' ? manualMeal : 'none',
      dietaryPreferences: manualAttendance === 'attending' ? manualDietary : [],
      allergyNotes: manualAttendance === 'attending' ? manualAllergy : '',
      songRequest: '',
      message: 'Added by host',
      tableAssignment: manualTable,
    };

    const err = validateRsvpDraft(draft);
    if (err) {
      setManualError(err);
      return;
    }

    setBusyAction(true);
    try {
      await createOrUpdateGuestRsvp(user.uid, draft, null, true);
      setShowAddModal(false);
      setManualName('');
      setManualEmail('');
      setManualPartySize(2);
      setManualDietary([]);
      setManualAllergy('');
      setManualTable('');
      setActionNotice(`Added ${draft.guestName} to the live guest list.`);
    } catch {
      setManualError('Failed to save manual RSVP.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplyPreset = (presetType: EventType) => {
    const preset = EVENT_PRESETS[presetType];
    setSettingsDraft(preset.settings);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSettingsSaving(true);
    try {
      await saveEventSettings(user.uid, settingsDraft);
      onSettingsUpdated(settingsDraft);
      setShowSettingsModal(false);
      setActionNotice('Event microsite details updated live.');
    } catch {
      setActionNotice('Could not save event settings. Please verify all fields.');
    } finally {
      setSettingsSaving(false);
    }
  };

  // Gate 1: Auth loading
  if (!authReady) {
    return (
      <section className="py-24 max-w-[1200px] mx-auto px-6 lg:px-10">
        <p className="text-sm text-[#5B6059]">Verifying host session...</p>
      </section>
    );
  }

  // Gate 2: Not signed in
  if (!user) {
    return (
      <section className="py-20 lg:py-28 max-w-[1200px] mx-auto px-6 lg:px-10">
        <div className="max-w-xl bg-white border border-[#E2E4DF] p-8 sm:p-12">
          <p className="text-xs text-[#5B6059] mb-2">Host Access</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#161816] mb-4">
            Live Host Summary
          </h1>
          <p className="text-sm text-[#5B6059] leading-relaxed mb-8">
            Sign in with your Google organizer account to view real-time headcount, dietary and
            allergy tallies, seating assignments, and CSV catering exports. Guest details are
            strictly protected and never exposed publicly.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-6 py-3 text-sm font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={() => onReturnToInvite('top')}
              className="px-4 py-3 text-sm text-[#5B6059] hover:text-[#161816] cursor-pointer"
            >
              Back to Invitation
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Gate 3: Signed in as a Guest (not Host Admin)
  if (!isHost) {
    return (
      <section className="py-20 lg:py-28 max-w-[1200px] mx-auto px-6 lg:px-10">
        <div className="max-w-2xl bg-white border border-[#E2E4DF] p-8 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E2E4DF] mb-6">
            <div>
              <p className="text-xs text-[#5B6059] mb-1">Guest Account</p>
              <h1 className="font-serif text-3xl text-[#161816]">Your RSVP Status</h1>
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="text-xs text-[#5B6059] hover:text-[#161816] underline underline-offset-4 cursor-pointer"
            >
              Sign out ({user.email})
            </button>
          </div>

          <p className="text-sm text-[#5B6059] leading-relaxed mb-8">
            The full guest roster and catering summary are restricted to the event host. You can
            review or update your own response below.
          </p>

          {userOwnRsvp ? (
            <div className="bg-[#F9F9F8] border border-[#E2E4DF] p-6 mb-8">
              <p className="font-serif text-2xl text-[#161816]">{userOwnRsvp.guestName}</p>
              <p className="text-xs text-[#1B3B2B] font-medium mt-1">
                {userOwnRsvp.attendance === 'attending'
                  ? `Confirmed · Party of ${userOwnRsvp.partySize}`
                  : 'Declined'}
              </p>
              {userOwnRsvp.dietaryPreferences.length > 0 && (
                <p className="text-xs text-[#5B6059] mt-3">
                  Dietary:{' '}
                  {userOwnRsvp.dietaryPreferences
                    .map((d) => DIETARY_OPTIONS.find((opt) => opt.id === d)?.label ?? d)
                    .join(' · ')}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#161816] mb-8">
              You have not submitted an RSVP under this account yet.
            </p>
          )}

          <button
            type="button"
            onClick={() => onReturnToInvite('rsvp')}
            className="px-6 py-3 text-sm font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors cursor-pointer"
          >
            {userOwnRsvp ? 'Edit Your RSVP' : 'Go to RSVP Form'}
          </button>
        </div>
      </section>
    );
  }

  // Verified Host Live Summary View
  return (
    <section className="py-12 lg:py-16">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E2E4DF]">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6059] mb-2">
              <span>Host Summary</span>
              <span aria-hidden="true">·</span>
              <span>{settings.title}</span>
              <span aria-hidden="true">·</span>
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="underline underline-offset-4 hover:text-[#161816] cursor-pointer"
              >
                Sign out
              </button>
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#161816] tracking-tight">
              Live Guest &amp; Catering Summary
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Guest</span>
            </button>
            <button
              type="button"
              onClick={openSettingsModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-[#E2E4DF] text-[#161816] hover:border-[#1B3B2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Event Settings</span>
            </button>
            <button
              type="button"
              disabled={rsvps.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-[#E2E4DF] text-[#161816] hover:border-[#1B3B2B] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            {rsvps.length < 7 && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleLoadSamples()}
                className="px-4 py-2.5 text-xs font-medium bg-[#F2F3F0] border border-[#E2E4DF] text-[#161816] hover:border-[#1B3B2B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busyAction ? 'Loading...' : 'Load Sample Guest List'}
              </button>
            )}
          </div>
        </div>

        {actionNotice && (
          <div
            role="status"
            className="mt-6 flex items-center justify-between gap-4 bg-white border border-[#E2E4DF] px-5 py-3 text-xs text-[#161816]"
          >
            <span>{actionNotice}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setActionNotice(null)}
              className="text-[#5B6059] hover:text-[#161816] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {rsvpError && (
          <div
            role="alert"
            className="mt-6 bg-[#FEF2F2] border border-[#991B1B]/30 px-5 py-3 text-xs text-[#991B1B]"
          >
            {rsvpError}
          </div>
        )}

        {/* 4-Column Live KPI Strip */}
        <div className="mt-8 border-t border-b border-[#E2E4DF] bg-white">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#E2E4DF]">
            <div className="p-6">
              <p className="text-xs text-[#5B6059]">Confirmed Headcount</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-medium text-[#161816] tabular-nums">
                  {summary.confirmedHeadcount}
                </span>
                <span className="font-mono text-xs text-[#5B6059] tabular-nums">
                  / {settings.capacity} ({summary.capacityPct}%)
                </span>
              </div>
              <div className="mt-3 h-1 w-full bg-[#ECEEE9] overflow-hidden">
                <div
                  className="h-full bg-[#1B3B2B] transition-all duration-300"
                  style={{ width: `${summary.capacityPct}%` }}
                />
              </div>
            </div>

            <div className="p-6">
              <p className="text-xs text-[#5B6059]">Attending Parties</p>
              <p className="mt-2 font-mono text-3xl font-medium text-[#161816] tabular-nums">
                {summary.attendingCount}
              </p>
              <p className="mt-2 text-xs text-[#5B6059] font-mono tabular-nums">
                Avg {summary.avgPartySize} guests / party
              </p>
            </div>

            <div className="p-6">
              <p className="text-xs text-[#5B6059]">Regretfully Declined</p>
              <p className="mt-2 font-mono text-3xl font-medium text-[#161816] tabular-nums">
                {summary.declinedCount}
              </p>
              <p className="mt-2 text-xs text-[#5B6059] font-mono tabular-nums">
                {rsvps.length} total responses
              </p>
            </div>

            <div className="p-6">
              <p className="text-xs text-[#5B6059]">Dietary &amp; Allergy Flags</p>
              <p className="mt-2 font-mono text-3xl font-medium text-[#1B3B2B] tabular-nums">
                {summary.dietaryFlaggedParties}
              </p>
              <p className="mt-2 text-xs text-[#5B6059] font-mono tabular-nums">
                {summary.allergyWatchlist.length} specific kitchen notes
              </p>
            </div>
          </div>
        </div>

        {/* Catering Breakdown & Allergy Watchlist */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Entrées & Dietary Preferences */}
          <div className="lg:col-span-7 space-y-10">
            <div>
              <h2 className="font-serif text-2xl text-[#161816] mb-4">Entrée Selections</h2>
              <div className="border-t border-[#E2E4DF] divide-y divide-[#E2E4DF]">
                {MEAL_OPTIONS.map((meal) => {
                  const count = summary.mealCounts[meal.id] ?? 0;
                  const pct =
                    summary.confirmedHeadcount > 0
                      ? Math.round((count / summary.confirmedHeadcount) * 100)
                      : 0;
                  return (
                    <div key={meal.id} className="py-4">
                      <div className="flex items-baseline justify-between gap-4 text-sm">
                        <span className="font-medium text-[#161816]">{meal.label}</span>
                        <span className="font-mono text-xs text-[#5B6059] tabular-nums">
                          {count} guests ({pct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-[#ECEEE9] overflow-hidden">
                        <div
                          className="h-full bg-[#1B3B2B] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="font-serif text-2xl text-[#161816] mb-4">
                Dietary Preferences Summary
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-[#E2E4DF] bg-white">
                {DIETARY_OPTIONS.map((opt) => {
                  const counts = summary.dietaryCounts[opt.id];
                  return (
                    <div
                      key={opt.id}
                      className="p-4 border-r border-b border-[#E2E4DF] flex flex-col justify-between"
                    >
                      <span className="text-xs text-[#5B6059]">{opt.label}</span>
                      <div className="mt-2 flex items-baseline gap-1.5">
                        <span
                          className={`font-mono text-xl font-medium tabular-nums ${
                            counts.parties > 0 ? 'text-[#1B3B2B]' : 'text-[#8E948C]'
                          }`}
                        >
                          {counts.guests}
                        </span>
                        <span className="text-[11px] text-[#5B6059] font-mono tabular-nums">
                          ({counts.parties} {counts.parties === 1 ? 'party' : 'parties'})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Allergy Watchlist & Song Requests */}
          <div className="lg:col-span-5 space-y-10">
            <div>
              <h2 className="font-serif text-2xl text-[#161816] mb-4">
                Kitchen &amp; Allergy Watchlist
              </h2>
              {summary.allergyWatchlist.length === 0 ? (
                <div className="border border-[#E2E4DF] bg-white p-6 text-xs text-[#5B6059]">
                  No specific allergy or accessibility notes recorded yet.
                </div>
              ) : (
                <ul className="border-t border-[#E2E4DF] divide-y divide-[#E2E4DF] bg-white border-x border-b">
                  {summary.allergyWatchlist.map((r) => (
                    <li key={r.id} className="p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-medium text-[#161816]">{r.guestName}</p>
                        <span className="text-xs font-mono text-[#5B6059] tabular-nums">
                          Party of {r.partySize}
                          {r.tableAssignment ? ` · ${r.tableAssignment}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#5B6059] mt-1.5 leading-relaxed">
                        {r.allergyNotes}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h2 className="font-serif text-2xl text-[#161816] mb-4">Reception Song Queue</h2>
              {summary.songQueue.length === 0 ? (
                <div className="border border-[#E2E4DF] bg-white p-6 text-xs text-[#5B6059]">
                  Guest song requests will appear here as responses arrive.
                </div>
              ) : (
                <ul className="border-t border-[#E2E4DF] divide-y divide-[#E2E4DF]">
                  {summary.songQueue.map((entry, idx) => (
                    <li
                      key={`${entry.guestName}-${idx}`}
                      className="py-3 flex items-baseline justify-between gap-4 text-xs"
                    >
                      <span className="font-medium text-[#161816]">{entry.song}</span>
                      <span className="text-[#5B6059] shrink-0">{entry.guestName}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Live Guest Roster Table */}
        <div className="mt-16 pt-12 border-t border-[#E2E4DF]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-6">
            <div>
              <p className="text-xs text-[#5B6059] mb-1">Real-Time Directory</p>
              <h2 className="font-serif text-3xl text-[#161816]">Guest Roster</h2>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#5B6059] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search guest, email, table..."
                  aria-label="Search guest roster"
                  className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-white border border-[#E2E4DF] text-[#161816] placeholder:text-[#8E948C] focus:outline-none focus:border-[#1B3B2B]"
                />
              </div>

              <div
                role="tablist"
                aria-label="Filter guest roster"
                className="inline-flex items-center gap-1 p-1 bg-[#F2F3F0] border border-[#E2E4DF]"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'attending', label: 'Attending' },
                    { id: 'declined', label: 'Declined' },
                    { id: 'dietary', label: 'Dietary' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white text-[#161816] shadow-xs'
                        : 'text-[#5B6059] hover:text-[#161816]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingRsvps ? (
            <div className="bg-white border border-[#E2E4DF] p-10 text-sm text-[#5B6059]">
              Loading live responses...
            </div>
          ) : filteredRsvps.length === 0 ? (
            <div className="bg-white border border-[#E2E4DF] p-10 text-center">
              <p className="font-serif text-2xl text-[#161816] mb-2">
                {rsvps.length === 0 ? 'No guest responses yet' : 'No matching guests found'}
              </p>
              <p className="text-xs text-[#5B6059] max-w-md mx-auto mb-6">
                {rsvps.length === 0
                  ? 'Share your invitation link to collect live RSVPs, add a guest manually, or load a sample guest list to preview the full catering breakdown.'
                  : 'Try adjusting your search or status filter.'}
              </p>
              {rsvps.length === 0 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleLoadSamples()}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] cursor-pointer"
                >
                  Load Sample Guest List
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E2E4DF] overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#E2E4DF] bg-[#F9F9F8] text-xs font-medium text-[#5B6059]">
                    <th className="py-3.5 px-5">Guest &amp; Party</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Party</th>
                    <th className="py-3.5 px-4">Entrée &amp; Dietary</th>
                    <th className="py-3.5 px-4">Table</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4DF] text-sm">
                  {filteredRsvps.map((r) => {
                    const mealLabel =
                      MEAL_OPTIONS.find((m) => m.id === r.mealChoice)?.label ??
                      (r.attendance === 'declined' ? '—' : 'Chef Selection');
                    const dietSummary = r.dietaryPreferences
                      .map((d) => DIETARY_OPTIONS.find((o) => o.id === d)?.label ?? d)
                      .join(', ');

                    return (
                      <tr key={r.id} className="hover:bg-[#F9F9F8]/70 align-top">
                        <td className="py-4 px-5">
                          <p className="font-medium text-[#161816]">{r.guestName}</p>
                          <p className="text-xs text-[#5B6059] mt-0.5">{r.guestEmail}</p>
                          {r.additionalGuests.length > 0 && (
                            <p className="text-xs text-[#5B6059] mt-1">
                              With: {r.additionalGuests.join(', ')}
                            </p>
                          )}
                          {r.message && (
                            <p className="text-xs font-serif italic text-[#5B6059] mt-1.5 max-w-xs">
                              “{r.message}”
                            </p>
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              r.attendance === 'attending'
                                ? 'text-[#1B3B2B]'
                                : 'text-[#5B6059]'
                            }`}
                          >
                            {r.attendance === 'attending' ? 'Attending' : 'Declined'}
                          </span>
                        </td>

                        <td className="py-4 px-4 text-right font-mono text-xs text-[#161816] tabular-nums">
                          {r.partySize}
                        </td>

                        <td className="py-4 px-4">
                          <p className="text-xs text-[#161816]">{mealLabel}</p>
                          {dietSummary && (
                            <p className="text-xs text-[#1B3B2B] mt-1">{dietSummary}</p>
                          )}
                          {r.allergyNotes && (
                            <p className="text-xs text-[#5B6059] mt-1 max-w-xs">
                              Note: {r.allergyNotes}
                            </p>
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {r.attendance === 'declined' ? (
                            <span className="text-xs text-[#8E948C]">—</span>
                          ) : editingTableId === r.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={VALIDATION_LIMITS.tableAssignmentMax}
                                value={tableDraft}
                                onChange={(e) => setTableDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveTable(r.id);
                                  } else if (e.key === 'Escape') {
                                    setEditingTableId(null);
                                  }
                                }}
                                placeholder="Table 01"
                                autoFocus
                                className="w-24 px-2 py-1 text-xs bg-white border border-[#1B3B2B] text-[#161816] focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label="Save table assignment"
                                onClick={() => void handleSaveTable(r.id)}
                                className="p-1 text-[#1B3B2B] hover:bg-[#F2F3F0] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTableId(r.id);
                                setTableDraft(r.tableAssignment);
                              }}
                              className="text-xs font-mono text-[#161816] hover:text-[#1B3B2B] underline underline-offset-4 decoration-[#D4D8D0] cursor-pointer tabular-nums"
                            >
                              {savedTableId === r.id
                                ? 'Saved'
                                : r.tableAssignment || 'Assign'}
                            </button>
                          )}
                        </td>

                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          {confirmDeleteId === r.id ? (
                            <div className="inline-flex items-center gap-2.5 text-xs">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleDelete(r.id)}
                                className="text-[#991B1B] font-medium underline underline-offset-4 cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#5B6059] hover:text-[#161816] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Remove ${r.guestName}`}
                              onClick={() => setConfirmDeleteId(r.id)}
                              className="inline-flex items-center gap-1 text-xs text-[#5B6059] hover:text-[#991B1B] cursor-pointer py-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Manual Guest Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-guest-title"
          className="fixed inset-0 z-50 bg-[#161816]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E4DF] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E4DF] mb-6">
              <h2 id="add-guest-title" className="font-serif text-2xl text-[#161816]">
                Record Guest RSVP
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowAddModal(false)}
                className="p-2 text-[#5B6059] hover:text-[#161816] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {manualError && (
              <p className="mb-4 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B]/30 px-3 py-2">
                {manualError}
              </p>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Guest Name *</label>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Email *</label>
                  <input
                    type="email"
                    required
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Response</label>
                  <select
                    value={manualAttendance}
                    onChange={(e) => setManualAttendance(e.target.value as AttendanceStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  >
                    <option value="attending">Attending</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>

                {manualAttendance === 'attending' && (
                  <div>
                    <label className="block text-xs text-[#5B6059] mb-1.5">Party Size</label>
                    <select
                      value={manualPartySize}
                      onChange={(e) => setManualPartySize(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {manualAttendance === 'attending' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#5B6059] mb-1.5">Entrée</label>
                      <select
                        value={manualMeal}
                        onChange={(e) => setManualMeal(e.target.value as MealChoice)}
                        className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                      >
                        {MEAL_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#5B6059] mb-1.5">
                        Table Assignment
                      </label>
                      <input
                        type="text"
                        maxLength={VALIDATION_LIMITS.tableAssignmentMax}
                        value={manualTable}
                        onChange={(e) => setManualTable(e.target.value)}
                        placeholder="e.g. Table 04"
                        className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#5B6059] mb-2">
                      Dietary Preferences
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {DIETARY_OPTIONS.map((opt) => {
                        const active = manualDietary.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setManualDietary((prev) =>
                                prev.includes(opt.id)
                                  ? prev.filter((d) => d !== opt.id)
                                  : [...prev, opt.id]
                              )
                            }
                            className={`px-2.5 py-2 text-xs border text-left cursor-pointer ${
                              active
                                ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                                : 'bg-[#F9F9F8] text-[#161816] border-[#E2E4DF]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#5B6059] mb-1.5">
                      Allergy or Accessibility Notes
                    </label>
                    <textarea
                      rows={2}
                      value={manualAllergy}
                      onChange={(e) => setManualAllergy(e.target.value)}
                      placeholder="Optional kitchen notes"
                      className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                    />
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-[#E2E4DF] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs text-[#5B6059] hover:text-[#161816] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] disabled:opacity-50 cursor-pointer"
                >
                  {busyAction ? 'Saving...' : 'Save Guest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Settings Modal (Switch between Wedding / Milestone / Community Meetup or customize) */}
      {showSettingsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-settings-title"
          className="fixed inset-0 z-50 bg-[#161816]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E4DF] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E4DF] mb-6">
              <h2 id="event-settings-title" className="font-serif text-2xl text-[#161816]">
                Customize Event Microsite
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowSettingsModal(false)}
                className="p-2 text-[#5B6059] hover:text-[#161816] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#5B6059] mb-2">
                  Event Format Preset
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'wedding', label: 'Wedding' },
                      { id: 'milestone', label: 'Milestone Party' },
                      { id: 'meetup', label: 'Community Meetup' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset.id)}
                      className={`px-3 py-2.5 text-xs font-medium border transition-colors cursor-pointer ${
                        settingsDraft.eventType === preset.id
                          ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                          : 'bg-[#F9F9F8] text-[#161816] border-[#E2E4DF] hover:border-[#1B3B2B]/40'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Event Title</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.eventTitleMax}
                    value={settingsDraft.title}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">
                    Guest Capacity
                  </label>
                  <input
                    type="number"
                    min={VALIDATION_LIMITS.minCapacity}
                    max={VALIDATION_LIMITS.maxCapacity}
                    required
                    value={settingsDraft.capacity}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        capacity: Number(e.target.value) || 50,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#5B6059] mb-1.5">Invitation Subtitle</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.eventSubtitleMax}
                  value={settingsDraft.subtitle}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, subtitle: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">
                    Event Start Date &amp; Time (ISO)
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsDraft.dateIso}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, dateIso: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">RSVP Deadline</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.rsvpDeadlineMax}
                    value={settingsDraft.rsvpDeadline}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, rsvpDeadline: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Venue Name</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.venueNameMax}
                    value={settingsDraft.venueName}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, venueName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5B6059] mb-1.5">Dress Code</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.dressCodeMax}
                    value={settingsDraft.dressCode}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, dressCode: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#5B6059] mb-1.5">Venue Address</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.venueAddressMax}
                  value={settingsDraft.venueAddress}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, venueAddress: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F9F9F8] border border-[#E2E4DF] focus:outline-none focus:border-[#1B3B2B]"
                />
              </div>

              <div className="pt-4 border-t border-[#E2E4DF] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2 text-xs text-[#5B6059] hover:text-[#161816] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={settingsSaving}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] disabled:opacity-50 cursor-pointer"
                >
                  {settingsSaving ? 'Publishing...' : 'Save & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
