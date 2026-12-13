import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HeroCountdown } from './components/HeroCountdown';
import { HostSummaryView } from './components/HostSummaryView';
import { RsvpSection } from './components/RsvpSection';
import { ScheduleSection } from './components/ScheduleSection';
import { TopNav } from './components/TopNav';
import { VenueSection } from './components/VenueSection';
import { EVENT_PRESETS } from './data/eventPresets';
import {
  auth,
  isHostAdminUser,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  checkIsAdminRecord,
  fetchEventSettings,
  subscribeHostRsvps,
  subscribeUserRsvp,
} from './lib/rsvpService';
import type { EventSettings, RsvpRecord } from './types/event';

function EventMicrositeApp() {
  const [activeView, setActiveView] = useState<'invite' | 'host'>(() =>
    window.location.hash === '#host' ? 'host' : 'invite'
  );
  const [settings, setSettings] = useState<EventSettings>(EVENT_PRESETS.wedding.settings);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isHost, setIsHost] = useState(false);

  const [userRsvps, setUserRsvps] = useState<RsvpRecord[]>([]);
  const [hostRsvps, setHostRsvps] = useState<RsvpRecord[]>([]);
  const [loadingHostRsvps, setLoadingHostRsvps] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);

  // Sync view with URL hash
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#host') {
        setActiveView('host');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Load saved public event configuration once on mount
  useEffect(() => {
    let active = true;
    fetchEventSettings()
      .then((saved) => {
        if (active && saved) {
          setSettings(saved);
        }
      })
      .catch(() => {
        // Fallback smoothly to default wedding preset
      });
    return () => {
      active = false;
    };
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        if (isHostAdminUser(nextUser)) {
          setIsHost(true);
        } else {
          const adminDocExists = await checkIsAdminRecord(nextUser.uid);
          setIsHost(adminDocExists);
        }
      } else {
        setIsHost(false);
        setUserRsvps([]);
        setHostRsvps([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to the signed-in user's own RSVP(s)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setUserRsvps([]);
      return;
    }
    const unsub = subscribeUserRsvp(
      uid,
      (records) => {
        setUserRsvps(records);
      },
      () => {
        // Handled cleanly in service logs
      }
    );
    return unsub;
  }, [authReady, uid]);

  // Subscribe to the full live host roster ONLY when verified host opens Host Summary
  useEffect(() => {
    if (!authReady || !uid || !isHost || activeView !== 'host') {
      return;
    }
    setLoadingHostRsvps(true);
    setHostError(null);
    const unsub = subscribeHostRsvps(
      (records) => {
        setHostRsvps(records);
        setLoadingHostRsvps(false);
      },
      (err) => {
        setHostError(err.message);
        setLoadingHostRsvps(false);
      }
    );
    return unsub;
  }, [authReady, uid, isHost, activeView]);

  const handleSelectView = useCallback((view: 'invite' | 'host', sectionId?: string) => {
    setActiveView(view);
    if (view === 'host') {
      window.history.replaceState(null, '', '#host');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.replaceState(null, '', sectionId ? `#${sectionId}` : '#top');
    window.requestAnimationFrame(() => {
      if (!sectionId || sectionId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    try {
      return await signInWithGoogle();
    } catch {
      return null;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  // Find the user's personal (non-sample, non-host-entry) RSVP for the RSVP form receipt
  const ownPersonalRsvp = useMemo(() => {
    const personal = userRsvps.find(
      (r) => !r.id.startsWith('sample_') && !r.id.startsWith('host_entry_')
    );
    return personal ?? null;
  }, [userRsvps]);

  const activePreset = EVENT_PRESETS[settings.eventType] ?? EVENT_PRESETS.wedding;

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F9F8] text-[#161816]">
      <TopNav
        brandTitle={settings.title}
        activeView={activeView}
        onSelectView={handleSelectView}
      />

      <main className="flex-1">
        {activeView === 'invite' ? (
          <>
            <HeroCountdown
              settings={settings}
              eyebrow={activePreset.eyebrow}
              region={activePreset.logistics.region}
              heroCaption={activePreset.heroCaption}
              onJumpToRsvp={() => handleSelectView('invite', 'rsvp')}
              onJumpToSchedule={() => handleSelectView('invite', 'schedule')}
            />

            <ScheduleSection items={activePreset.schedule} />

            <VenueSection
              settings={settings}
              logistics={activePreset.logistics}
              venueCaption={activePreset.venueCaption}
            />

            <RsvpSection
              settings={settings}
              diningCaption={activePreset.diningCaption}
              user={user}
              authReady={authReady}
              existingRsvp={ownPersonalRsvp}
              onSignIn={handleSignIn}
              onOpenHostSummary={() => handleSelectView('host')}
              isHost={isHost}
            />
          </>
        ) : (
          <HostSummaryView
            user={user}
            authReady={authReady}
            isHost={isHost}
            rsvps={hostRsvps}
            loadingRsvps={loadingHostRsvps}
            rsvpError={hostError}
            userOwnRsvp={ownPersonalRsvp}
            settings={settings}
            onSettingsUpdated={setSettings}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onReturnToInvite={(sectionId) => handleSelectView('invite', sectionId)}
          />
        )}
      </main>

      <Footer
        settings={settings}
        hostNames={activePreset.hostNames}
        onSelectView={handleSelectView}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EventMicrositeApp />
    </ErrorBoundary>
  );
}
