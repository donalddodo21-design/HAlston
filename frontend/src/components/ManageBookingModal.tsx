import React, { useState } from 'react';
import { X, Search, Calendar, Users, MapPin, MessageCircle, Check, Clock } from 'lucide-react';
import { formatNaira, formatShortDate, lookupReservation } from '../api/client';
import type { ReservationData } from '../types/halston';

interface ManageBookingModalProps {
  onClose: () => void;
}

const ManageBookingModal: React.FC<ManageBookingModalProps> = ({ onClose }) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<ReservationData | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setBooking(null);
    try {
      const data = await lookupReservation(code.trim());
      setBooking(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No reservation matched that code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-booking-heading"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="btn btn-ghost btn-sm"
          style={{ position: 'absolute', top: 'var(--s-4)', right: 'var(--s-4)', minWidth: '44px', padding: 0 }}
        >
          <X size={20} />
        </button>

        <h2 id="manage-booking-heading" className="heading-lg" style={{ marginBottom: 'var(--s-2)', paddingRight: '44px' }}>
          Manage your reservation
        </h2>
        <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
          Enter your booking reference (for example <strong className="tabular-nums">HAL-DEMO01</strong>) to check your
          status and stay details without logging in.
        </p>

        <form onSubmit={handleLookup} style={{ display: 'flex', gap: 'var(--s-2)', marginBottom: 'var(--s-6)' }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="ref-code-input" className="field-label">Booking reference</label>
            <input
              id="ref-code-input"
              type="text"
              className="field-input tabular-nums"
              placeholder="HAL-XXXXXX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ alignSelf: 'flex-end' }}
            disabled={loading}
          >
            <Search size={15} /> {loading ? 'Checking…' : 'Look up'}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            style={{
              padding: 'var(--s-3) var(--s-4)',
              borderRadius: 'var(--r-sm)',
              background: 'var(--danger-bg)',
              color: 'var(--danger)',
              fontSize: '0.875rem',
            }}
          >
            {error}
          </div>
        )}

        {booking && (
          <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--s-3)',
                marginBottom: 'var(--s-3)',
              }}
            >
              <span className="tabular-nums" style={{ fontWeight: 600, letterSpacing: '0.06em' }}>
                {booking.reference_code}
              </span>
              <span className={`tag ${booking.status === 'confirmed' ? 'tag-verified' : 'tag-caution'}`}>
                {booking.status === 'confirmed' ? <Check size={14} /> : <Clock size={14} />}
                {booking.status}
              </span>
            </div>

            <h3 className="heading-md" style={{ marginBottom: 'var(--s-3)' }}>
              {booking.property_title}
            </h3>

            <div className="text-sm text-muted tabular-nums" style={{ display: 'grid', gap: 'var(--s-2)', marginBottom: 'var(--s-4)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} /> {booking.district}, Abuja
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Calendar size={15} /> {formatShortDate(booking.check_in)} to{' '}
                {formatShortDate(booking.check_out)} ({booking.total_nights} night
                {booking.total_nights === 1 ? '' : 's'})
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Users size={15} /> {booking.guest_name}, {booking.guest_count} guest
                {booking.guest_count === 1 ? '' : 's'}
              </span>
            </div>

            <div
              className="tabular-nums"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 'var(--s-3)',
                borderTop: '1px solid var(--line)',
                marginBottom: 'var(--s-4)',
                fontWeight: 600,
              }}
            >
              <span>Total amount</span>
              <span>{formatNaira(booking.total_amount)}</span>
            </div>

            <a
              href={booking.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
              style={{ width: '100%' }}
            >
              <MessageCircle size={16} /> Message concierge on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageBookingModal;
