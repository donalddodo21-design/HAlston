import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Wifi,
  Star,
  MapPin,
  Bed,
  Users,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import { fetchProperties, formatNaira } from '../api/client';
import type { AppView, PropertySummary } from '../types/halston';

interface HeroProps {
  onSubmitPrompt: (prompt: string) => void;
  onNavigate: (view: AppView) => void;
  onSelectProperty: (propertyId: string) => void;
  isSubmitting?: boolean;
}

const PLACEHOLDERS = [
  '2-bedroom in Jahi this weekend for 4 people, under 150k, with parking and backup power',
  'Quiet residence near Maitama for 3 nights with reliable Wi-Fi',
  '2-bedroom in Jahi or Jabi next weekend with a pool',
  'Three apartments close together near Transcorp for 10 wedding guests',
];

const QUICK_PROMPTS = [
  {
    label: '2BR in Jahi this weekend, under ₦150k, parking & power',
    prompt: '2 bedroom in Jahi this weekend for 4 people under 150k with parking and good power',
  },
  {
    label: 'Quiet 2BR around Maitama next weekend',
    prompt: 'Quiet 2 bedroom around Maitama next weekend with Wi-Fi',
  },
  {
    label: '3BR in Wuse 2 or Garki for 6 guests',
    prompt: '3 bedroom in Wuse 2 or Garki for 6 guests this weekend',
  },
];

const Hero: React.FC<HeroProps> = ({
  onSubmitPrompt,
  onNavigate,
  onSelectProperty,
  isSubmitting = false,
}) => {
  const [prompt, setPrompt] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [featured, setFeatured] = useState<PropertySummary[]>([]);

  useEffect(() => {
    fetchProperties({ sort: 'recommended' })
      .then((res) => setFeatured(res.properties.slice(0, 3)))
      .catch(() => setFeatured([]));
  }, []);

  // Calm placeholder cycle every 4.5s (no jittery character-by-character typing)
  useEffect(() => {
    const id = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % PLACEHOLDERS.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isSubmitting) {
      onSubmitPrompt(prompt.trim());
    }
  };

  const leadStay = featured[0];
  const companionStays = featured.slice(1, 3);

  return (
    <div>
      {/* 1. ASYMMETRIC ARCHITECTURAL HERO */}
      <section className="hero-band">
        <div className="container">
          <div className="hero-split">
            {/* Left: Editorial headline + Natural Language Request Folio */}
            <div>
              <h1 className="display-hero" style={{ marginBottom: 'var(--s-4)' }}>
                Don’t search.
                <br />
                <span className="halston-highlight">
                  Tell Halston.
                  <svg viewBox="0 0 260 22" fill="none" aria-hidden="true">
                    <path
                      d="M4 16 C64 4, 178 3, 256 13"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p
                className="body-measure text-muted"
                style={{ fontSize: '1.0625rem', marginBottom: 'var(--s-8)' }}
              >
                Describe your trip in plain English. Every Abuja residence we recommend has been
                visited in person to verify backup power, internet speed, water supply, and real
                photos.
              </p>

              <form onSubmit={handleSubmit}>
                <div className="hero-folio-box">
                  <label htmlFor="halston-nlp-input" className="field-label">
                    What are you looking for?
                  </label>

                  <textarea
                    id="halston-nlp-input"
                    className="hero-textarea"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (prompt.trim() && !isSubmitting) onSubmitPrompt(prompt.trim());
                      }
                    }}
                    placeholder={PLACEHOLDERS[placeholderIndex]}
                    rows={3}
                  />

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 'var(--s-3)',
                      marginTop: 'var(--s-4)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate('match_wizard')}
                      className="btn btn-ghost btn-sm"
                    >
                      <SlidersHorizontal size={15} /> Prefer step-by-step filters
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary btn-lg"
                      disabled={!prompt.trim() || isSubmitting}
                    >
                      {isSubmitting ? 'Reading request…' : 'Find my stay'}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </form>

              <div style={{ marginTop: 'var(--s-4)' }}>
                <p className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>
                  Or try an example request:
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className="chip"
                      onClick={() => {
                        setPrompt(item.prompt);
                        onSubmitPrompt(item.prompt);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Real Abuja Residence Photograph with flat solid dossier caption */}
            <div>
              <div
                className="surface"
                style={{ overflow: 'hidden', cursor: leadStay ? 'pointer' : 'default' }}
                onClick={() => {
                  if (leadStay) onSelectProperty(leadStay.property_id);
                }}
              >
                <img
                  src={
                    leadStay?.cover_image_url ||
                    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop'
                  }
                  alt={leadStay ? `${leadStay.title} in ${leadStay.district}, Abuja` : 'Verified Abuja residence'}
                  width={900}
                  height={675}
                  style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' }}
                />
                <div style={{ padding: 'var(--s-6)', background: 'var(--bg)' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 'var(--s-3)',
                      marginBottom: 'var(--s-2)',
                    }}
                  >
                    <span className="heading-md">
                      {leadStay?.title || 'The Halston Residence, Jahi'}
                    </span>
                    {leadStay && (
                      <span className="tabular-nums" style={{ fontWeight: 600 }}>
                        {formatNaira(leadStay.nightly_price)}
                        <span className="text-sm text-muted" style={{ fontWeight: 400 }}>
                          /night
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {leadStay
                      ? `${leadStay.district}, Abuja. ${leadStay.bedrooms} bedrooms, up to ${leadStay.max_guests} guests. ${leadStay.power_setup_details || 'Verified 24/7 backup power'}.`
                      : 'Jahi, Abuja. Physically inspected for 24/7 inverter power, Wi-Fi speed, and estate security.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ASYMMETRIC RESIDENCE SHOWCASE (varied scale, not 3 identical boxes) */}
      {featured.length > 0 && (
        <section style={{ padding: 'var(--s-24) 0 var(--s-16)' }}>
          <div className="container">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                gap: 'var(--s-4)',
                marginBottom: 'var(--s-8)',
              }}
            >
              <div>
                <h2 className="heading-xl" style={{ marginBottom: 'var(--s-2)' }}>
                  Verified residences in Abuja
                </h2>
                <p className="body-measure text-muted">
                  Eleven inspected apartments, terraces, and villas across Jahi, Jabi, Maitama,
                  Wuse 2, Garki, and Asokoro.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onNavigate('discover')}
              >
                Browse all 11 stays <ArrowRight size={16} />
              </button>
            </div>

            <div className="editorial-showcase">
              {/* Large Lead Residence */}
              {leadStay && (
                <article
                  className="surface surface-interactive"
                  onClick={() => onSelectProperty(leadStay.property_id)}
                  style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                >
                  <img
                    src={leadStay.cover_image_url}
                    alt={leadStay.title}
                    width={960}
                    height={640}
                    style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover' }}
                  />
                  <div style={{ padding: 'var(--s-6)', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 'var(--s-3)',
                        marginBottom: 'var(--s-3)',
                      }}
                    >
                      <span className="tag tag-verified">
                        <ShieldCheck size={14} /> Verified in person
                      </span>
                      {leadStay.avg_rating != null ? (
                        <span className="tabular-nums text-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                          <Star size={14} /> {leadStay.avg_rating.toFixed(1)} ({leadStay.review_count})
                        </span>
                      ) : (
                        <span className="text-sm text-muted">New listing</span>
                      )}
                    </div>

                    <h3 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
                      {leadStay.title}
                    </h3>
                    <p className="text-sm text-muted" style={{ marginBottom: 'var(--s-4)' }}>
                      {leadStay.district}, Abuja. {leadStay.bedrooms} bedrooms, {leadStay.bathrooms}{' '}
                      baths, up to {leadStay.max_guests} guests.
                    </p>

                    <div
                      style={{
                        marginTop: 'auto',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 'var(--s-4)',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 'var(--s-4)', fontSize: '0.875rem' }} className="text-muted">
                        {leadStay.has_247_power && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Zap size={14} className="text-verified" /> 24/7 power
                          </span>
                        )}
                        {leadStay.amenities.includes('wifi') && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Wifi size={14} className="text-verified" /> Wi-Fi
                          </span>
                        )}
                      </div>
                      <span className="heading-md tabular-nums">
                        {formatNaira(leadStay.nightly_price)}
                        <span className="text-sm text-muted" style={{ fontFamily: 'var(--font-body)', fontWeight: 400 }}>
                          /night
                        </span>
                      </span>
                    </div>
                  </div>
                </article>
              )}

              {/* Stacked Companion Residences */}
              <div className="editorial-stack">
                {companionStays.map((prop) => (
                  <article
                    key={prop.property_id}
                    className="surface surface-interactive"
                    onClick={() => onSelectProperty(prop.property_id)}
                    style={{
                      overflow: 'hidden',
                      display: 'grid',
                      gridTemplateColumns: 'minmax(140px, 0.85fr) minmax(0, 1.15fr)',
                      flex: 1,
                    }}
                  >
                    <img
                      src={prop.cover_image_url}
                      alt={prop.title}
                      width={480}
                      height={360}
                      style={{ width: '100%', height: '100%', minHeight: '200px', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        padding: 'var(--s-6)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 'var(--s-3)',
                      }}
                    >
                      <div>
                        <span
                          className="text-sm text-muted"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: 'var(--s-2)' }}
                        >
                          <MapPin size={14} /> {prop.district}
                        </span>
                        <h3 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>
                          {prop.title}
                        </h3>
                        <div
                          className="text-sm text-muted"
                          style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Bed size={14} /> {prop.bedrooms} bed
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Users size={14} /> Up to {prop.max_guests}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span className="tabular-nums" style={{ fontWeight: 600, fontSize: '1.0625rem' }}>
                          {formatNaira(prop.nightly_price)}
                          <span className="text-sm text-muted" style={{ fontWeight: 400 }}>/night</span>
                        </span>
                        {prop.avg_rating != null && (
                          <span className="tabular-nums text-sm text-muted">
                            ★ {prop.avg_rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. THREE WAYS TO FIND A STAY — ARCHITECTURAL LEDGER (no icon grid, no 01/02/03) */}
      <section style={{ padding: 'var(--s-16) 0' }}>
        <div className="container">
          <h2 className="heading-xl" style={{ marginBottom: 'var(--s-8)' }}>
            Three ways to book with Halston
          </h2>

          <div>
            <div className="ledger-row">
              <h3 className="heading-lg">Halston Match</h3>
              <p className="body-measure text-muted">
                State your neighbourhood, dates, guest count, and ceiling rate. We score available
                residences against your actual requirements and explain every fit and tradeoff.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onNavigate('match_wizard')}
              >
                Start a match <ArrowRight size={16} />
              </button>
            </div>

            <div className="ledger-row">
              <h3 className="heading-lg">Halston Discover</h3>
              <p className="body-measure text-muted">
                Browse the complete Abuja catalogue directly. Filter by district, bedroom count,
                nightly price, parking, pool, or backup power without creating an account.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onNavigate('discover')}
              >
                Open catalogue <ArrowRight size={16} />
              </button>
            </div>

            <div className="ledger-row">
              <h3 className="heading-lg">Halston Concierge</h3>
              <p className="body-measure text-muted">
                Planning for a wedding party, multi-apartment group, or ground-floor access? Talk to
                a specialist on WhatsApp with your trip details already attached.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onNavigate('concierge')}
              >
                Talk to concierge <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. VERIFICATION STANDARD + PARTNER INVITATION */}
      <section style={{ background: 'var(--surface)', padding: 'var(--s-16) 0' }}>
        <div className="container">
          <div className="grid-2" style={{ gap: 'var(--s-12)', alignItems: 'start' }}>
            <div>
              <h2 className="heading-xl" style={{ marginBottom: 'var(--s-4)' }}>
                No site inspection, no listing.
              </h2>
              <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-6)' }}>
                Every residence on Halston is walked by our team in Abuja before a guest can see it.
                We record the actual power hardware, measure internet speed, confirm running water,
                and verify the owner’s right to host.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onNavigate('partners')}
              >
                List your Abuja property <ArrowRight size={16} />
              </button>
            </div>

            <div className="surface" style={{ padding: 'var(--s-8)' }}>
              <h3 className="heading-md" style={{ marginBottom: 'var(--s-6)' }}>
                What our inspector confirms on site
              </h3>
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'grid',
                  gap: 'var(--s-4)',
                }}
              >
                {[
                  'Inverter and generator switchover tested under load',
                  'Measured Wi-Fi download speed inside bedrooms and living room',
                  'Running water pressure and bathroom plumbing checked',
                  'Original photos matched against the actual rooms',
                  'Estate gate access and check-in procedure verified',
                  'Exact street address held privately until booking confirmation',
                ].map((item) => (
                  <li
                    key={item}
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--s-3)' }}
                  >
                    <Check size={18} className="text-verified" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Hero;
