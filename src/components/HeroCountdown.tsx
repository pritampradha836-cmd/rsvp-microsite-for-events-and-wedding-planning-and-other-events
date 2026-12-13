import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
import type { EventSettings } from '../types/event';
import { EVENT_IMAGES } from '../data/eventPresets';
import { EventImage } from './EventImage';

interface HeroCountdownProps {
  settings: EventSettings;
  eyebrow: string;
  region: string;
  heroCaption: string;
  onJumpToRsvp: () => void;
  onJumpToSchedule: () => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function computeTimeRemaining(targetIso: string): TimeRemaining {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

export function HeroCountdown({
  settings,
  eyebrow,
  region,
  heroCaption,
  onJumpToRsvp,
  onJumpToSchedule,
}: HeroCountdownProps) {
  const [remaining, setRemaining] = useState<TimeRemaining>(() =>
    computeTimeRemaining(settings.dateIso)
  );

  useEffect(() => {
    setRemaining(computeTimeRemaining(settings.dateIso));
    const timer = window.setInterval(() => {
      setRemaining(computeTimeRemaining(settings.dateIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [settings.dateIso]);

  const formattedDate = useMemo(() => {
    const parsed = new Date(settings.dateIso);
    if (Number.isNaN(parsed.getTime())) return settings.dateIso;
    return parsed.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [settings.dateIso]);

  const formattedTime = useMemo(() => {
    const parsed = new Date(settings.dateIso);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
  }, [settings.dateIso]);

  const pad = (val: number) => String(val).padStart(2, '0');

  return (
    <section id="top" className="pt-12 pb-16 lg:pt-16 lg:pb-24 border-b border-[#E2E4DF]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
        {/* Quiet editorial metadata lead-in (zero pills) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B6059] mb-6">
          <span>{eyebrow}</span>
          <span aria-hidden="true">·</span>
          <span>{formattedDate}</span>
          <span aria-hidden="true">·</span>
          <span>{region}</span>
        </div>

        {/* Hero headline + invitation statement */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-10 lg:mb-12">
          <div className="lg:col-span-7">
            <h1
              className="font-serif font-normal text-[#161816] tracking-tight leading-[1.03]"
              style={{ fontSize: 'clamp(2.75rem, 5.2vw, 4.75rem)' }}
            >
              {settings.title}
            </h1>
          </div>
          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-[15px] sm:text-base text-[#5B6059] leading-relaxed max-w-prose mb-6">
              {settings.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onJumpToRsvp}
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B]"
              >
                Confirm Attendance
              </button>
              <button
                type="button"
                onClick={onJumpToSchedule}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#161816] hover:text-[#1B3B2B] underline underline-offset-4 decoration-[#C8CCC4] hover:decoration-[#1B3B2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2"
              >
                <span>Day-of Schedule</span>
                <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Dominant 16:9 Architectural Photography Anchor */}
        <EventImage
          src={EVENT_IMAGES.hero}
          alt={`${settings.venueName} prepared for ${settings.title}`}
          caption={heroCaption}
          aspectClass="aspect-[16/9]"
          fallbackTitle={settings.venueName}
        />

        {/* Full-Width Live Countdown Strip & Operational Utility Ribbon */}
        <div className="mt-10 lg:mt-14 border-t border-b border-[#E2E4DF]">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#E2E4DF]">
            <div className="py-6 px-4 sm:px-6">
              <p className="font-mono text-3xl sm:text-4xl font-normal text-[#161816] tabular-nums tracking-tight">
                {remaining.isPast ? '00' : String(remaining.days)}
              </p>
              <p className="text-xs text-[#5B6059] mt-1.5">Days Remaining</p>
            </div>
            <div className="py-6 px-4 sm:px-6">
              <p className="font-mono text-3xl sm:text-4xl font-normal text-[#161816] tabular-nums tracking-tight">
                {pad(remaining.hours)}
              </p>
              <p className="text-xs text-[#5B6059] mt-1.5">Hours</p>
            </div>
            <div className="py-6 px-4 sm:px-6">
              <p className="font-mono text-3xl sm:text-4xl font-normal text-[#161816] tabular-nums tracking-tight">
                {pad(remaining.minutes)}
              </p>
              <p className="text-xs text-[#5B6059] mt-1.5">Minutes</p>
            </div>
            <div className="py-6 px-4 sm:px-6">
              <p className="font-mono text-3xl sm:text-4xl font-normal text-[#1B3B2B] tabular-nums tracking-tight">
                {pad(remaining.seconds)}
              </p>
              <p className="text-xs text-[#5B6059] mt-1.5">
                {remaining.isPast ? 'Celebration Underway' : 'Seconds'}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E2E4DF] py-4 px-4 sm:px-6 bg-[#F2F3F0]/60 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#5B6059]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-[#161816]">{settings.venueName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formattedDate}
                {formattedTime ? ` at ${formattedTime}` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Kindly reply by {settings.rsvpDeadline}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Capacity {settings.capacity}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
