import { Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { EVENT_IMAGES } from '../data/eventPresets';
import type { EventSettings, VenueLogistics } from '../types/event';
import { EventImage } from './EventImage';

interface VenueSectionProps {
  settings: EventSettings;
  logistics: VenueLogistics;
  venueCaption: string;
}

export function VenueSection({ settings, logistics, venueCaption }: VenueSectionProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${settings.venueName}, ${settings.venueAddress}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${settings.venueName} ${settings.venueAddress}`
  )}`;

  return (
    <section id="venue" className="py-20 lg:py-28 border-b border-[#E2E4DF] bg-[#F2F3F0]/45">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
        <div className="mb-12 lg:mb-14">
          <p className="text-xs text-[#5B6059] mb-2">02. Location &amp; Arrival</p>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#161816] tracking-tight">
            {settings.venueName}
          </h2>
        </div>

        {/* Balanced 2-column architectural split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col">
            <EventImage
              src={EVENT_IMAGES.venue}
              alt={`${settings.venueName} courtyard and stone colonnade`}
              caption={venueCaption}
              aspectClass="aspect-[4/3] lg:h-full lg:aspect-auto min-h-[320px]"
              className="h-full"
              fallbackTitle={settings.venueName}
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between">
            <dl className="border-t border-[#E2E4DF] divide-y divide-[#E2E4DF]">
              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">Address</dt>
                <dd className="sm:col-span-8 text-sm text-[#161816]">
                  <p className="font-medium">{settings.venueAddress}</p>
                  <p className="text-xs font-mono text-[#5B6059] mt-1 tabular-nums">
                    {logistics.coordinatesLabel} · {logistics.region}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 mt-3">
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B3B2B] hover:text-[#132A1E] underline underline-offset-4 cursor-pointer py-1"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Address Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Address</span>
                        </>
                      )}
                    </button>
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#161816] hover:text-[#1B3B2B] underline underline-offset-4 py-1"
                    >
                      <span>Open Directions</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </dd>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">
                  Train &amp; Shuttle
                </dt>
                <dd className="sm:col-span-8 text-sm text-[#5B6059] leading-relaxed">
                  {logistics.transit}
                </dd>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">
                  Parking &amp; Valet
                </dt>
                <dd className="sm:col-span-8 text-sm text-[#5B6059] leading-relaxed">
                  {logistics.parking}
                </dd>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">Attire</dt>
                <dd className="sm:col-span-8 text-sm text-[#5B6059] leading-relaxed">
                  {settings.dressCode}
                </dd>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">
                  Accessibility
                </dt>
                <dd className="sm:col-span-8 text-sm text-[#5B6059] leading-relaxed">
                  {logistics.accessibility}
                </dd>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <dt className="sm:col-span-4 text-xs font-medium text-[#5B6059]">
                  Nearby Stays
                </dt>
                <dd className="sm:col-span-8 space-y-3">
                  {logistics.accommodations.map((stay) => (
                    <div key={stay.name} className="text-sm">
                      <p className="font-medium text-[#161816]">
                        {stay.name}{' '}
                        <span className="font-normal text-xs text-[#5B6059]">
                          · {stay.distance}
                        </span>
                      </p>
                      <p className="text-xs text-[#5B6059] mt-0.5">{stay.note}</p>
                    </div>
                  ))}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
