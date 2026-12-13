import { useState } from 'react';
import type { ScheduleItem } from '../types/event';

interface ScheduleSectionProps {
  items: ScheduleItem[];
}

type SegmentFilter = 'all' | 'arrival' | 'main' | 'evening';

const SEGMENTS: { id: SegmentFilter; label: string }[] = [
  { id: 'all', label: 'Full Day' },
  { id: 'arrival', label: 'Arrival' },
  { id: 'main', label: 'Main Program' },
  { id: 'evening', label: 'Dining & Evening' },
];

export function ScheduleSection({ items }: ScheduleSectionProps) {
  const [segment, setSegment] = useState<SegmentFilter>('all');

  const visibleItems =
    segment === 'all' ? items : items.filter((item) => item.segment === segment);

  return (
    <section id="schedule" className="py-20 lg:py-28 border-b border-[#E2E4DF]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
        {/* Section header + interactive segmented filter */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 lg:mb-14">
          <div>
            <p className="text-xs text-[#5B6059] mb-2">01. Order of Events</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#161816] tracking-tight">
              Day-of Schedule
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter schedule by time of day"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F3F0] border border-[#E2E4DF] self-start md:self-auto"
          >
            {SEGMENTS.map((tab) => {
              const isActive = segment === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSegment(tab.id)}
                  className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#161816] shadow-xs'
                      : 'text-[#5B6059] hover:text-[#161816]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological editorial ledger */}
        <ol className="border-t border-[#E2E4DF] divide-y divide-[#E2E4DF]">
          {visibleItems.map((item, idx) => (
            <li
              key={item.id}
              className="py-7 lg:py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline"
            >
              <div className="md:col-span-3 flex items-baseline gap-4">
                <span className="font-mono text-sm font-medium text-[#1B3B2B] tabular-nums">
                  {item.time}
                </span>
                <span className="text-xs text-[#5B6059] font-mono tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="md:col-span-4">
                <h3 className="font-serif text-2xl font-normal text-[#161816] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-[#5B6059] mt-1">{item.location}</p>
              </div>

              <div className="md:col-span-5">
                <p className="text-sm text-[#5B6059] leading-relaxed max-w-prose">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
