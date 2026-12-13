import { Menu, X } from 'lucide-react';
import { useState } from 'react';

interface TopNavProps {
  brandTitle: string;
  activeView: 'invite' | 'host';
  onSelectView: (view: 'invite' | 'host', sectionId?: string) => void;
}

export function TopNav({ brandTitle, activeView, onSelectView }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (view: 'invite' | 'host', sectionId?: string) => {
    setMobileOpen(false);
    onSelectView(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F9F9F8]/95 backdrop-blur-sm border-b border-[#E2E4DF]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('invite', 'top');
          }}
          className="font-serif text-2xl font-medium tracking-tight text-[#161816] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B3B2B]"
        >
          {brandTitle}
        </a>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B6059]"
        >
          <a
            href="#schedule"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('invite', 'schedule');
            }}
            className="hover:text-[#161816] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Schedule
          </a>
          <a
            href="#venue"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('invite', 'venue');
            }}
            className="hover:text-[#161816] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Venue
          </a>
          <a
            href="#rsvp"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('invite', 'rsvp');
            }}
            className="hover:text-[#161816] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 py-1"
          >
            RSVP
          </a>
          <button
            type="button"
            onClick={() => handleLinkClick('host')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer underline-offset-4 hover:underline ${
              activeView === 'host'
                ? 'text-[#1B3B2B] underline font-semibold'
                : 'hover:text-[#161816]'
            }`}
          >
            Host Summary
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              activeView === 'host'
                ? handleLinkClick('invite', 'top')
                : handleLinkClick('invite', 'rsvp')
            }
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-xs font-semibold tracking-wide bg-[#1B3B2B] text-white hover:bg-[#132A1E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3B2B]"
          >
            {activeView === 'host' ? 'View Invitation' : 'Respond Now'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#161816] hover:bg-[#F2F3F0] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E4DF] bg-[#F9F9F8] px-6 py-5">
          <nav className="flex flex-col gap-3 text-sm font-medium text-[#161816]">
            <button
              type="button"
              onClick={() => handleLinkClick('invite', 'schedule')}
              className="text-left py-2.5 border-b border-[#E2E4DF] cursor-pointer"
            >
              Schedule
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('invite', 'venue')}
              className="text-left py-2.5 border-b border-[#E2E4DF] cursor-pointer"
            >
              Venue
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('invite', 'rsvp')}
              className="text-left py-2.5 border-b border-[#E2E4DF] cursor-pointer"
            >
              RSVP
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('host')}
              className="text-left py-2.5 border-b border-[#E2E4DF] text-[#1B3B2B] font-semibold cursor-pointer"
            >
              Host Summary
            </button>
            <button
              type="button"
              onClick={() =>
                activeView === 'host'
                  ? handleLinkClick('invite', 'top')
                  : handleLinkClick('invite', 'rsvp')
              }
              className="mt-2 w-full py-3 text-center text-sm font-semibold bg-[#1B3B2B] text-white cursor-pointer"
            >
              {activeView === 'host' ? 'View Invitation' : 'Respond Now'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
