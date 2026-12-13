import type { EventSettings } from '../types/event';

interface FooterProps {
  settings: EventSettings;
  hostNames: string;
  onSelectView: (view: 'invite' | 'host', sectionId?: string) => void;
}

export function Footer({ settings, hostNames, onSelectView }: FooterProps) {
  return (
    <footer className="py-12 lg:py-16 bg-[#F9F9F8]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
        <div>
          <p className="font-serif text-2xl text-[#161816]">{settings.title}</p>
          <p className="text-xs text-[#5B6059] mt-1.5">
            {hostNames} · {settings.venueName}
          </p>
          <p className="text-xs text-[#5B6059] mt-0.5">{settings.venueAddress}</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[#5B6059]">
          <button
            type="button"
            onClick={() => onSelectView('invite', 'schedule')}
            className="hover:text-[#161816] underline-offset-4 hover:underline cursor-pointer"
          >
            Schedule
          </button>
          <button
            type="button"
            onClick={() => onSelectView('invite', 'venue')}
            className="hover:text-[#161816] underline-offset-4 hover:underline cursor-pointer"
          >
            Venue
          </button>
          <button
            type="button"
            onClick={() => onSelectView('invite', 'rsvp')}
            className="hover:text-[#161816] underline-offset-4 hover:underline cursor-pointer"
          >
            RSVP
          </button>
          <button
            type="button"
            onClick={() => onSelectView('host')}
            className="hover:text-[#161816] underline-offset-4 hover:underline cursor-pointer"
          >
            Host Summary
          </button>
        </div>
      </div>
    </footer>
  );
}
