import React, { useState } from 'react';
import {
  X,
  Check,
  Copy,
  MessageCircle,
  AlertTriangle,
  Calendar,
  Users,
  Bookmark,
} from 'lucide-react';
import { createReservation, formatNaira, formatShortDate } from '../api/client';
import type { GuestProfile, ReservationData } from '../types/halston';

interface GuestCheckoutProps {
  propertyId: string;
  propertyTitle: string;
  district: string;
  checkIn: string;
  checkOut: string;
  guestCount: number;
  totalAmount: number;
  totalNights: number;
  requestId?: string | null;
  guestProfile: GuestProfile | null;
  onSaveGuestProfile: (profile: GuestProfile) => void;
  onClose: () => void;
  onConflictReturnToMatch: () => void;
}

const GuestCheckout: React.FC<GuestCheckoutProps> = ({
  propertyId,
  propertyTitle,
  district,
  checkIn,
  checkOut,
  guestCount,
  totalAmount,
  totalNights,
  requestId,
  guestProfile,
  onSaveGuestProfile,
  onClose,
  onConflictReturnToMatch,
}) => {
  const [step, setStep] = useState<'form' | 'processing' | 'success' | 'conflict'>('form');
  const [name, setName] = useState(guestProfile?.name || '');
  const [phone, setPhone] = useState(guestProfile?.phone || '');
  const [email, setEmail] = useState(guestProfile?.email || '');
  const [specialRequests, setSpecialRequests] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; phone?: string }>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ReservationData | null>(null);
  const [copied, setCopied] = useState(false);
  const [profileSaved, setProfileSaved] = useState(Boolean(guestProfile?.name));

  const validateField = (field: 'name' | 'phone', val: string) => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === 'name') {
        next.name = val.trim().length < 2 ? 'Enter your full name.' : undefined;
      }
      if (field === 'phone') {
        const digits = val.replace(/\D/g, '');
        next.phone = digits.length < 10 ? 'Enter a valid WhatsApp or phone number.' : undefined;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameInvalid = name.trim().length < 2;
    const phoneInvalid = phone.replace(/\D/g, '').length < 10;
    if (nameInvalid || phoneInvalid) {
      setFieldErrors({
        name: nameInvalid ? 'Enter your full name.' : undefined,
        phone: phoneInvalid ? 'Enter a valid WhatsApp or phone number.' : undefined,
      });
      return;
    }

    setErrorMsg(null);
    setStep('processing');

    try {
      const result = await createReservation({
        request_id: requestId ?? null,
        property_id: propertyId,
        check_in: checkIn,
        check_out: checkOut,
        guest_count: guestCount,
        guest: {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
        },
        special_requests: specialRequests.trim() || null,
      });

      if (result.ok) {
        setReservation(result.data);
        setStep('success');
      } else if (result.conflict) {
        setErrorMsg(result.message);
        setStep('conflict');
      } else {
        setErrorMsg(result.message);
        setStep('form');
      }
    } catch {
      setErrorMsg('Unable to reach Halston right now. Please try again in a moment.');
      setStep('form');
    }
  };

  const copyCode = () => {
    if (!reservation) return;
    navigator.clipboard.writeText(reservation.reference_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-heading"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reservation modal"
          className="btn btn-ghost btn-sm"
          style={{ position: 'absolute', top: 'var(--s-4)', right: 'var(--s-4)', minWidth: '44px', padding: 0 }}
        >
          <X size={20} />
        </button>

        {step === 'form' && (
          <>
            <h2 id="checkout-heading" className="heading-lg" style={{ marginBottom: 'var(--s-1)', paddingRight: '44px' }}>
              Reserve your stay
            </h2>
            <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
              {propertyTitle} in {district}, Abuja. No account needed.
            </p>

            <div
              className="surface-muted text-sm tabular-nums"
              style={{
                padding: 'var(--s-3) var(--s-4)',
                marginBottom: 'var(--s-6)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 'var(--s-2)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <Calendar size={15} />
                {formatShortDate(checkIn)} to {formatShortDate(checkOut)} ({totalNights} night
                {totalNights === 1 ? '' : 's'})
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <Users size={15} /> {guestCount} guest{guestCount === 1 ? '' : 's'}
              </span>
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: 'var(--s-3) var(--s-4)',
                  borderRadius: 'var(--r-sm)',
                  background: 'var(--danger-bg)',
                  color: 'var(--danger)',
                  fontSize: '0.875rem',
                  marginBottom: 'var(--s-4)',
                }}
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: 'var(--s-4)' }}>
              <div>
                <label htmlFor="guest-name" className="field-label">Full name</label>
                <input
                  id="guest-name"
                  required
                  type="text"
                  autoComplete="name"
                  className="field-input"
                  placeholder="Amaka Obi"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={(e) => validateField('name', e.target.value)}
                />
                {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="guest-phone" className="field-label">Phone or WhatsApp number</label>
                <input
                  id="guest-phone"
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className="field-input tabular-nums"
                  placeholder="+234 803 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={(e) => validateField('phone', e.target.value)}
                />
                {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
              </div>

              <div>
                <label htmlFor="guest-email" className="field-label">Email address (optional)</label>
                <input
                  id="guest-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="field-input"
                  placeholder="amaka@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="guest-notes" className="field-label">Arrival notes (optional)</label>
                <input
                  id="guest-notes"
                  type="text"
                  className="field-input"
                  placeholder="Arriving around 8 PM"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                />
              </div>

              <div
                className="surface-muted tabular-nums"
                style={{
                  padding: 'var(--s-4)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div className="text-sm text-muted">Total stay amount</div>
                  <div className="text-sm text-muted">Confirmed off-platform via concierge</div>
                </div>
                <span className="heading-lg">{formatNaira(totalAmount)}</span>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
                Confirm reservation request
              </button>
            </form>
          </>
        )}

        {step === 'processing' && (
          <div style={{ padding: 'var(--s-12) 0', textAlign: 'center' }} aria-live="polite">
            <h2 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
              Checking availability and holding your dates…
            </h2>
            <p className="text-muted text-sm">Keep this window open for a moment.</p>
          </div>
        )}

        {step === 'conflict' && (
          <div style={{ padding: 'var(--s-4) 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', marginBottom: 'var(--s-3)' }}>
              <AlertTriangle size={22} className="text-caution" />
              <h2 className="heading-lg">Those dates were just taken</h2>
            </div>
            <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
              {errorMsg || 'Another guest reserved these dates just before you confirmed.'} Return
              to see other verified residences that match your trip.
            </p>
            <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
              <button type="button" className="btn btn-primary" onClick={onConflictReturnToMatch}>
                View other matching stays
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setStep('form')}>
                Pick different dates
              </button>
            </div>
          </div>
        )}

        {step === 'success' && reservation && (
          <div>
            <span className="tag tag-verified" style={{ marginBottom: 'var(--s-3)' }}>
              <Check size={14} /> Pending confirmation
            </span>
            <h2 id="checkout-heading" className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
              Reservation received
            </h2>
            <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
              Your dates at <strong>{reservation.property_title}</strong> are being held. Message
              our concierge on WhatsApp with your reference below to complete payment and receive
              check-in details.
            </p>

            <div className="surface-muted" style={{ padding: 'var(--s-6)', marginBottom: 'var(--s-6)' }}>
              <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-1)' }}>
                Booking reference
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--s-3)' }}>
                <span className="heading-xl tabular-nums" style={{ letterSpacing: '0.06em' }}>
                  {reservation.reference_code}
                </span>
                <button
                  type="button"
                  onClick={copyCode}
                  className="btn btn-outline btn-sm"
                >
                  {copied ? (
                    <>
                      <Check size={15} className="text-verified" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={15} /> Copy
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-muted tabular-nums" style={{ marginTop: 'var(--s-3)' }}>
                {formatShortDate(reservation.check_in)} to {formatShortDate(reservation.check_out)},{' '}
                {reservation.guest_count} guest{reservation.guest_count === 1 ? '' : 's'},{' '}
                <strong>{formatNaira(reservation.total_amount)}</strong>
              </p>
            </div>

            <div style={{ display: 'grid', gap: 'var(--s-3)', marginBottom: 'var(--s-6)' }}>
              <a
                href={reservation.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-lg"
                style={{ width: '100%' }}
              >
                <MessageCircle size={17} /> Confirm on WhatsApp
              </a>
              <button type="button" onClick={onClose} className="btn btn-outline" style={{ width: '100%' }}>
                Close window
              </button>
            </div>

            {!profileSaved && (
              <div
                className="surface"
                style={{ padding: 'var(--s-4)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--s-3)' }}
              >
                <div className="text-sm">
                  <strong>Save your details for next time?</strong>
                  <div className="text-muted">Pre-fills future Halston bookings on this device.</div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    onSaveGuestProfile({ name: name.trim(), phone: phone.trim(), email: email.trim() });
                    setProfileSaved(true);
                  }}
                >
                  <Bookmark size={14} /> Save profile
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GuestCheckout;
