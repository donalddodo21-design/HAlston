import React, { useState, useEffect } from 'react';
import { MessageCircle, Check, Phone, Clock, ShieldCheck, Send } from 'lucide-react';
import {
  ABUJA_DISTRICTS,
  HALSTON_PHONE_DISPLAY,
  buildWhatsAppUrl,
  submitConcierge,
} from '../api/client';
import type { ConciergePrefill, GuestProfile } from '../types/halston';

interface ConciergeProps {
  prefill: ConciergePrefill | null;
  guestProfile: GuestProfile | null;
}

const EXAMPLE_REQUESTS = [
  'We are 12 guests attending a wedding near Maitama and need three apartments close together.',
  'I need a ground-floor 2-bedroom residence for my parents because my mother cannot climb stairs.',
  'Quiet 2-bedroom around Wuse 2 or Maitama for a three-week corporate trip with reliable Wi-Fi.',
];

const Concierge: React.FC<ConciergeProps> = ({ prefill, guestProfile }) => {
  const [name, setName] = useState(guestProfile?.name || '');
  const [phone, setPhone] = useState(guestProfile?.phone || '');
  const [email, setEmail] = useState(guestProfile?.email || '');
  const [district, setDistrict] = useState(prefill?.desired_district || '');
  const [checkIn, setCheckIn] = useState(prefill?.check_in || '');
  const [checkOut, setCheckOut] = useState(prefill?.check_out || '');
  const [guests, setGuests] = useState(prefill?.guest_count ? String(prefill.guest_count) : '');
  const [budget, setBudget] = useState(prefill?.max_budget ? String(prefill.max_budget) : '');
  const [message, setMessage] = useState(prefill?.message || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    reference_code: string;
    message: string;
    whatsapp_url: string;
  } | null>(null);

  useEffect(() => {
    if (prefill) {
      if (prefill.desired_district) setDistrict(prefill.desired_district);
      if (prefill.check_in) setCheckIn(prefill.check_in);
      if (prefill.check_out) setCheckOut(prefill.check_out);
      if (prefill.guest_count) setGuests(String(prefill.guest_count));
      if (prefill.max_budget) setBudget(String(prefill.max_budget));
      if (prefill.message) setMessage(prefill.message);
    }
  }, [prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitConcierge({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        message: message.trim(),
        desired_district: district || undefined,
        check_in: checkIn || undefined,
        check_out: checkOut || undefined,
        guest_count: guests ? Number(guests) : undefined,
        max_budget: budget ? Number(budget) : undefined,
        originating_request_id: prefill?.originating_request_id,
      });
      setSubmitted(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="container panel-enter" style={{ maxWidth: '1040px', paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
      <div style={{ marginBottom: 'var(--s-8)' }}>
        <h1 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
          Talk directly to Halston Concierge
        </h1>
        <p className="body-measure text-muted">
          Some stays should not be forced through filters. Explain your trip in plain English and a
          stay specialist in Abuja will prepare suitable options for you.
        </p>
      </div>

      <div className="details-layout" style={{ gap: 'var(--s-8)' }}>
        <div className="surface" style={{ padding: 'var(--s-8)' }}>
          {submitted ? (
            <div>
              <span className="tag tag-verified" style={{ marginBottom: 'var(--s-3)' }}>
                <Check size={14} /> Concierge request logged
              </span>
              <h2 className="heading-xl tabular-nums" style={{ marginBottom: 'var(--s-3)' }}>
                Reference {submitted.reference_code}
              </h2>
              <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-6)' }}>
                {submitted.message}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}>
                <a
                  href={submitted.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp btn-lg"
                >
                  <MessageCircle size={17} /> Continue on WhatsApp
                </a>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setSubmitted(null);
                    setMessage('');
                  }}
                >
                  Send another request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 'var(--s-4)' }}>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
                Tell our Abuja specialists what you need
              </h2>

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

              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                <div>
                  <label htmlFor="con-name" className="field-label">Your name</label>
                  <input
                    id="con-name"
                    required
                    type="text"
                    autoComplete="name"
                    className="field-input"
                    placeholder="Tunde Bakare"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="con-phone" className="field-label">Phone or WhatsApp number</label>
                  <input
                    id="con-phone"
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="field-input tabular-nums"
                    placeholder="+234 803 000 0000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                <div>
                  <label htmlFor="con-email" className="field-label">Email (optional)</label>
                  <input
                    id="con-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    className="field-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="con-district" className="field-label">Preferred area (optional)</label>
                  <select
                    id="con-district"
                    className="field-select"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  >
                    <option value="">Any neighbourhood</option>
                    {ABUJA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                <div>
                  <label htmlFor="con-in" className="field-label">Check-in (optional)</label>
                  <input
                    id="con-in"
                    type="date"
                    className="field-input tabular-nums"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="con-out" className="field-label">Check-out (optional)</label>
                  <input
                    id="con-out"
                    type="date"
                    className="field-input tabular-nums"
                    value={checkOut}
                    min={checkIn}
                    onChange={(e) => setCheckOut(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                <div>
                  <label htmlFor="con-guests" className="field-label">Guests (optional)</label>
                  <input
                    id="con-guests"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    className="field-input tabular-nums"
                    placeholder="6"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="con-budget" className="field-label">Nightly budget in ₦ (optional)</label>
                  <input
                    id="con-budget"
                    type="number"
                    inputMode="numeric"
                    step={10000}
                    className="field-input tabular-nums"
                    placeholder="180000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="con-message" className="field-label">Describe your stay</label>
                <textarea
                  id="con-message"
                  required
                  rows={4}
                  className="field-textarea"
                  placeholder="Share group size, ground-floor access, nearby venue, or workspace needs"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>

              <div>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>
                  Examples you can click to prefill:
                </div>
                <div style={{ display: 'grid', gap: 'var(--s-2)' }}>
                  {EXAMPLE_REQUESTS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setMessage(ex)}
                      className="surface-muted text-sm text-muted"
                      style={{
                        border: '1px solid var(--line)',
                        padding: 'var(--s-3)',
                        minHeight: '44px',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      “{ex}”
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
                disabled={submitting}
              >
                <Send size={15} /> {submitting ? 'Sending request…' : 'Send to Halston Concierge'}
              </button>
            </form>
          )}
        </div>

        <aside style={{ display: 'grid', gap: 'var(--s-6)' }}>
          <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
            <h2 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
              Message directly on WhatsApp
            </h2>
            <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
              Start a WhatsApp conversation with an Abuja stay specialist. Your website details
              attach to the same Halston request.
            </p>
            <a
              href={buildWhatsAppUrl(
                message.trim()
                  ? `Hi Halston Concierge, here is what I need: ${message.trim()}`
                  : 'Hi Halston Concierge, I need personal assistance finding a verified stay in Abuja.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
              style={{ width: '100%', marginBottom: 'var(--s-3)' }}
            >
              <MessageCircle size={16} /> Message on WhatsApp
            </a>
            <div
              className="text-sm text-muted tabular-nums"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <Phone size={15} /> {HALSTON_PHONE_DISPLAY}
            </div>
          </div>

          <div className="surface" style={{ padding: 'var(--s-6)' }}>
            <h3 className="heading-md" style={{ marginBottom: 'var(--s-4)' }}>
              What our specialists handle
            </h3>
            <div className="text-sm text-muted" style={{ display: 'grid', gap: 'var(--s-3)' }}>
              <div style={{ display: 'flex', gap: 'var(--s-2)', alignItems: 'flex-start' }}>
                <Clock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Shortlisted Abuja options returned promptly without back-and-forth.</span>
              </div>
              <div style={{ display: 'flex', gap: 'var(--s-2)', alignItems: 'flex-start' }}>
                <ShieldCheck size={16} className="text-verified" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Every recommended property is checked in person for power, cleanliness, and host authority.</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default Concierge;
