import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  MapPin,
  Bed,
  Users,
  Check,
  Star,
  ShieldCheck,
  Zap,
  Droplets,
  Clock,
  Info,
  Share2,
  Minus,
  Plus,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Bath,
  AlertCircle,
} from 'lucide-react';
import {
  checkAvailability,
  fetchPropertyDetails,
  formatAmenity,
  formatNaira,
  getDefaultWeekendDates,
} from '../api/client';
import GuestCheckout from './GuestCheckout';
import type {
  AvailabilityData,
  ConciergePrefill,
  GuestProfile,
  PropertyDetailsData,
} from '../types/halston';

interface PropertyDetailsProps {
  propertyId: string;
  matchRequestId?: string | null;
  initialCheckIn?: string | null;
  initialCheckOut?: string | null;
  initialGuests?: number | null;
  guestProfile: GuestProfile | null;
  onSaveGuestProfile: (profile: GuestProfile) => void;
  onBack: () => void;
  backLabel?: string;
  onAskConcierge: (prefill: ConciergePrefill) => void;
  onConflictReturnToMatch?: () => void;
}

const PropertyDetails: React.FC<PropertyDetailsProps> = ({
  propertyId,
  matchRequestId,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  guestProfile,
  onSaveGuestProfile,
  onBack,
  backLabel = 'Back',
  onAskConcierge,
  onConflictReturnToMatch,
}) => {
  const defaultDates = getDefaultWeekendDates();
  const [property, setProperty] = useState<PropertyDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkIn, setCheckIn] = useState<string>(initialCheckIn || defaultDates.check_in);
  const [checkOut, setCheckOut] = useState<string>(initialCheckOut || defaultDates.check_out);
  const [guests, setGuests] = useState<number>(initialGuests || 2);
  const [availability, setAvailability] = useState<AvailabilityData | null>(null);
  const [checkingAvail, setCheckingAvail] = useState<boolean>(false);

  const [showCheckout, setShowCheckout] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPropertyDetails(propertyId, matchRequestId)
      .then((data) => {
        if (!active) return;
        setProperty(data);
        setGuests((g) => Math.min(g, data.max_guests));
      })
      .catch(() => {
        if (!active) return;
        setError('This residence is unavailable or no longer published.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId, matchRequestId]);

  useEffect(() => {
    if (!property || !checkIn || !checkOut) return;
    let active = true;
    setCheckingAvail(true);
    checkAvailability(property.property_id, checkIn, checkOut, guests)
      .then((res) => {
        if (active) setAvailability(res);
      })
      .catch(() => {
        if (active) setAvailability(null);
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });
    return () => {
      active = false;
    };
  }, [property, checkIn, checkOut, guests]);

  const handleShare = async () => {
    if (!property) return;
    const shareUrl = `${window.location.origin}/?property=${property.property_id}`;
    const shareText = `${property.title}, ${property.location.display_address} (${formatNaira(
      property.pricing.nightly_price
    )}/night) on Halston`;

    if (navigator.share) {
      try {
        await navigator.share({ title: property.title, text: shareText, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      // Ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <div className="container-narrow" style={{ padding: 'var(--s-24) var(--s-6)' }}>
        <p className="text-muted">Loading residence details…</p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="container-narrow" style={{ padding: 'var(--s-16) var(--s-6)' }}>
        <h1 className="heading-lg" style={{ marginBottom: 'var(--s-4)' }}>
          {error || 'Residence not found'}
        </h1>
        <button type="button" className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={16} /> {backLabel}
        </button>
      </div>
    );
  }

  const images = property.images || [];
  const effectiveNightly = availability?.nightly_price ?? property.pricing.nightly_price;
  const effectiveNights = availability?.total_nights ?? 2;
  const effectiveTotal = availability?.total_amount ?? effectiveNightly * effectiveNights;

  return (
    <article className="panel-enter" style={{ paddingBottom: 'var(--s-16)' }}>
      <div className="container" style={{ maxWidth: '1120px', paddingTop: 'var(--s-6)' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-3)',
            marginBottom: 'var(--s-6)',
          }}
        >
          <button
            type="button"
            onClick={onBack}
            className="btn btn-ghost btn-sm"
            style={{ paddingLeft: 0 }}
          >
            <ArrowLeft size={16} /> {backLabel}
          </button>

          <button type="button" onClick={handleShare} className="btn btn-outline btn-sm">
            {copiedShare ? (
              <>
                <Check size={15} className="text-verified" /> Link copied
              </>
            ) : (
              <>
                <Share2 size={15} /> Share residence
              </>
            )}
          </button>
        </div>

        {/* Photo Gallery with explicit width/height/aspect-ratio */}
        {images.length > 1 ? (
          <div className="gallery-grid" style={{ marginBottom: 'var(--s-8)', position: 'relative' }}>
            <img
              src={images[0].url}
              alt={property.title}
              width={960}
              height={600}
              className="gallery-main"
              onClick={() => setLightboxIdx(0)}
              style={{ cursor: 'pointer' }}
            />
            <div className="gallery-thumbs">
              {images.slice(1, 3).map((img, idx) => (
                <img
                  key={img.url + idx}
                  src={img.url}
                  alt={`${property.title} view ${idx + 2}`}
                  width={480}
                  height={300}
                  className="gallery-thumb-img"
                  onClick={() => setLightboxIdx(idx + 1)}
                  style={{ cursor: 'pointer' }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLightboxIdx(0)}
              className="btn btn-outline btn-sm"
              style={{ position: 'absolute', bottom: 'var(--s-4)', right: 'var(--s-4)' }}
            >
              View all {images.length} photos
            </button>
          </div>
        ) : (
          images[0] && (
            <div style={{ marginBottom: 'var(--s-8)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
              <img
                src={images[0].url}
                alt={property.title}
                width={1120}
                height={630}
                onClick={() => setLightboxIdx(0)}
                style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', cursor: 'pointer' }}
              />
            </div>
          )
        )}

        <div className="details-layout">
          {/* Left Residence Dossier */}
          <div style={{ display: 'grid', gap: 'var(--s-8)' }}>
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 'var(--s-3)',
                  marginBottom: 'var(--s-3)',
                }}
              >
                {property.match_context && (
                  <span className="tag tag-accent">
                    {property.match_context.category.replace('_', ' ')}
                  </span>
                )}
                <span className="tag tag-verified">
                  <ShieldCheck size={14} /> Halston verified
                </span>
                <span
                  className="text-sm text-muted"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <MapPin size={15} /> {property.location.display_address}
                </span>
                {property.rating.avg_rating != null ? (
                  <span
                    className="tabular-nums text-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                  >
                    <Star size={14} />
                    {property.rating.avg_rating.toFixed(1)}
                    <span className="text-muted" style={{ fontWeight: 400 }}>
                      ({property.rating.review_count} review{property.rating.review_count === 1 ? '' : 's'})
                    </span>
                  </span>
                ) : (
                  <span className="text-sm text-muted">New verified listing</span>
                )}
              </div>

              <h1 className="heading-xl" style={{ marginBottom: 'var(--s-4)' }}>
                {property.title}
              </h1>

              <div
                className="text-sm text-muted tabular-nums"
                style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-6)' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Bed size={16} /> {property.bedrooms} bedroom{property.bedrooms === 1 ? '' : 's'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Bath size={16} /> {property.bathrooms} bath
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Users size={16} /> Up to {property.max_guests} guests
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Info size={16} /> {formatAmenity(property.property_type)}
                </span>
              </div>
            </div>

            {property.match_context && property.match_context.match_reasons.length > 0 && (
              <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
                <h2 className="heading-md" style={{ marginBottom: 'var(--s-3)' }}>
                  Why Halston recommended this for your request
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2) var(--s-6)' }}>
                  {property.match_context.match_reasons.map((r) => (
                    <span
                      key={r}
                      className="text-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Check size={15} className="text-verified" /> {r}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Utilities Block */}
            <div
              style={{
                padding: 'var(--s-6)',
                borderRadius: 'var(--r-md)',
                background: 'var(--verified-bg)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 'var(--s-2)',
                  marginBottom: 'var(--s-4)',
                }}
              >
                <h2
                  className="heading-md"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--verified)' }}
                >
                  <ShieldCheck size={19} /> Physically inspected utilities
                </h2>
                {property.verification.verified_at && (
                  <span className="text-sm text-muted tabular-nums">
                    Inspected{' '}
                    {new Date(property.verification.verified_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>

              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                <div style={{ display: 'flex', gap: 'var(--s-3)', alignItems: 'flex-start' }}>
                  <Zap size={18} className="text-verified" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>Power setup</div>
                    <p className="text-muted text-sm">{property.power.setup_details}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--s-3)', alignItems: 'flex-start' }}>
                  <Droplets size={18} className="text-verified" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>Water supply</div>
                    <p className="text-muted text-sm">
                      {property.water_available
                        ? 'Confirmed reliable running water'
                        : 'Standard estate supply'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-3)' }}>
                About this residence
              </h2>
              <p className="body-measure text-muted">{property.description}</p>
            </div>

            {/* Amenities */}
            <div>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-4)' }}>
                What this stay includes
              </h2>
              <div className="grid-2" style={{ gap: 'var(--s-3)' }}>
                {property.amenities.map((am) => (
                  <div
                    key={am}
                    style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', fontSize: '0.9375rem' }}
                  >
                    <Check size={16} className="text-verified" style={{ flexShrink: 0 }} />
                    {formatAmenity(am)}
                  </div>
                ))}
              </div>
            </div>

            {/* Check-in & House Rules */}
            <div>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-4)' }}>
                Check-in and house rules
              </h2>
              <div className="grid-2" style={{ gap: 'var(--s-6)' }}>
                <div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: '0.9375rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginBottom: 'var(--s-3)',
                    }}
                  >
                    <Clock size={16} /> Arrival and departure
                  </h3>
                  <ul
                    className="text-muted text-sm tabular-nums"
                    style={{ paddingLeft: '18px', margin: 0, display: 'grid', gap: 'var(--s-2)' }}
                  >
                    <li>Check-in after {property.check_in.time}</li>
                    <li>Check-out before {property.check_out.time}</li>
                    <li>{formatAmenity(property.check_in.method)}</li>
                    <li>
                      Exact street access instructions are sent privately once your stay is
                      confirmed.
                    </li>
                  </ul>
                </div>

                <div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: '0.9375rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginBottom: 'var(--s-3)',
                    }}
                  >
                    <ShieldCheck size={16} /> House rules
                  </h3>
                  <ul
                    className="text-muted text-sm"
                    style={{ paddingLeft: '18px', margin: 0, display: 'grid', gap: 'var(--s-2)' }}
                  >
                    {property.house_rules.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sticky Reservation Ledger */}
          <aside style={{ position: 'sticky', top: '96px' }}>
            <div className="surface" style={{ padding: 'var(--s-6)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: 'var(--s-2)' }}>
                <span className="heading-xl tabular-nums">{formatNaira(effectiveNightly)}</span>
                <span className="text-muted text-sm">/ night</span>
              </div>
              {property.pricing.weekend_price &&
                property.pricing.weekend_price !== property.pricing.nightly_price && (
                  <p className="text-muted text-sm tabular-nums" style={{ marginBottom: 'var(--s-4)' }}>
                    Weekdays {formatNaira(property.pricing.nightly_price)}, weekends{' '}
                    {formatNaira(property.pricing.weekend_price)}
                  </p>
                )}

              <div className="grid-2" style={{ gap: 'var(--s-3)', marginBottom: 'var(--s-4)', marginTop: 'var(--s-4)' }}>
                <div>
                  <label htmlFor="detail-checkin" className="field-label">Check-in</label>
                  <input
                    id="detail-checkin"
                    type="date"
                    className="field-input tabular-nums"
                    value={checkIn}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setCheckIn(nextIn);
                      if (nextIn && checkOut && nextIn >= checkOut) {
                        const [y, m, d] = nextIn.split('-').map(Number);
                        const next = new Date(y, m - 1, d + Math.max(1, property.pricing.min_stay_nights));
                        setCheckOut(
                          `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
                            next.getDate()
                          ).padStart(2, '0')}`
                        );
                      }
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="detail-checkout" className="field-label">Check-out</label>
                  <input
                    id="detail-checkout"
                    type="date"
                    className="field-input tabular-nums"
                    value={checkOut}
                    min={checkIn}
                    onChange={(e) => setCheckOut(e.target.value)}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 'var(--s-2) var(--s-3)',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 'var(--r-sm)',
                  marginBottom: 'var(--s-4)',
                }}
              >
                <div>
                  <div className="text-sm text-muted">Guests</div>
                  <div className="tabular-nums" style={{ fontWeight: 600 }}>
                    {guests} guest{guests === 1 ? '' : 's'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
                  <button
                    type="button"
                    aria-label="Decrease guests"
                    className="btn btn-outline btn-sm"
                    style={{ minWidth: '44px', padding: 0 }}
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    disabled={guests <= 1}
                  >
                    <Minus size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Increase guests"
                    className="btn btn-outline btn-sm"
                    style={{ minWidth: '44px', padding: 0 }}
                    onClick={() => setGuests((g) => Math.min(property.max_guests, g + 1))}
                    disabled={guests >= property.max_guests}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: 'var(--s-4)' }} aria-live="polite">
                {checkingAvail ? (
                  <p className="text-sm text-muted">Checking availability…</p>
                ) : availability?.available ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--s-2)',
                      padding: 'var(--s-3)',
                      borderRadius: 'var(--r-sm)',
                      background: 'var(--verified-bg)',
                      color: 'var(--verified)',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                    }}
                  >
                    <Check size={16} /> Available for your selected dates
                  </div>
                ) : availability && !availability.available ? (
                  <div
                    role="alert"
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 'var(--s-2)',
                      padding: 'var(--s-3)',
                      borderRadius: 'var(--r-sm)',
                      background: 'var(--danger-bg)',
                      color: 'var(--danger)',
                      fontSize: '0.875rem',
                    }}
                  >
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{availability.reason || 'Unavailable for selected dates.'}</span>
                  </div>
                ) : null}
              </div>

              {/* Price Ledger (lines do real accounting work here) */}
              {availability?.available && (
                <div
                  className="tabular-nums"
                  style={{
                    padding: 'var(--s-4) 0',
                    borderTop: '1px solid var(--line)',
                    borderBottom: '1px solid var(--line)',
                    marginBottom: 'var(--s-6)',
                    display: 'grid',
                    gap: 'var(--s-2)',
                    fontSize: '0.9375rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="text-muted">
                      {formatNaira(availability.nightly_price)} × {availability.total_nights} night
                      {availability.total_nights === 1 ? '' : 's'}
                    </span>
                    <span>{formatNaira(availability.total_amount - availability.cleaning_fee)}</span>
                  </div>
                  {availability.cleaning_fee > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="text-muted">Cleaning fee</span>
                      <span>{formatNaira(availability.cleaning_fee)}</span>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 600,
                      paddingTop: 'var(--s-2)',
                      borderTop: '1px solid var(--line)',
                    }}
                  >
                    <span>Total</span>
                    <span>{formatNaira(availability.total_amount)}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowCheckout(true)}
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
                disabled={checkingAvail || (availability != null && !availability.available)}
              >
                Reserve this stay
              </button>

              <p className="text-muted text-sm" style={{ marginTop: 'var(--s-3)', textAlign: 'center' }}>
                No account required. Dates are held while our concierge confirms payment.
              </p>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', marginTop: 'var(--s-3)' }}
                onClick={() =>
                  onAskConcierge({
                    desired_district: property.location.district,
                    check_in: checkIn,
                    check_out: checkOut,
                    guest_count: guests,
                    bedrooms: property.bedrooms,
                    message: `Question about ${property.title} (${property.location.display_address}) for ${checkIn} to ${checkOut}.`,
                  })
                }
              >
                <MessageCircle size={15} /> Ask a Halston agent about this stay
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxIdx !== null && images[lightboxIdx] && (
        <div className="modal-backdrop" onClick={() => setLightboxIdx(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '960px',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close photo gallery"
              className="btn btn-outline btn-sm"
              style={{ position: 'absolute', top: '-54px', right: 0, minWidth: '44px', padding: 0 }}
            >
              <X size={20} />
            </button>

            {images.length > 1 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => setLightboxIdx((lightboxIdx - 1 + images.length) % images.length)}
                className="btn btn-outline btn-sm"
                style={{ position: 'absolute', left: 'var(--s-3)', minWidth: '44px', padding: 0 }}
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <img
              src={images[lightboxIdx].url}
              alt={`${property.title} photo ${lightboxIdx + 1}`}
              width={960}
              height={640}
              style={{
                maxWidth: '100%',
                maxHeight: '80vh',
                borderRadius: 'var(--r-md)',
                objectFit: 'contain',
              }}
            />

            {images.length > 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % images.length)}
                className="btn btn-outline btn-sm"
                style={{ position: 'absolute', right: 'var(--s-3)', minWidth: '44px', padding: 0 }}
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>
        </div>
      )}

      {showCheckout && (
        <GuestCheckout
          propertyId={property.property_id}
          propertyTitle={property.title}
          district={property.location.district}
          checkIn={checkIn}
          checkOut={checkOut}
          guestCount={guests}
          totalAmount={effectiveTotal}
          totalNights={effectiveNights}
          requestId={matchRequestId}
          guestProfile={guestProfile}
          onSaveGuestProfile={onSaveGuestProfile}
          onClose={() => setShowCheckout(false)}
          onConflictReturnToMatch={() => {
            setShowCheckout(false);
            if (onConflictReturnToMatch) onConflictReturnToMatch();
            else onBack();
          }}
        />
      )}
    </article>
  );
};

export default PropertyDetails;
