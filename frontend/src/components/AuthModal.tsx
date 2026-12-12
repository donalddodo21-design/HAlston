import React, { useState } from 'react';
import { X, UserCheck, LogOut } from 'lucide-react';
import type { GuestProfile } from '../types/halston';

interface AuthModalProps {
  guestProfile: GuestProfile | null;
  onSaveProfile: (profile: GuestProfile) => void;
  onClearProfile: () => void;
  onClose: () => void;
}

const AuthModal: React.FC<AuthModalProps> = ({
  guestProfile,
  onSaveProfile,
  onClearProfile,
  onClose,
}) => {
  const [name, setName] = useState(guestProfile?.name || '');
  const [phone, setPhone] = useState(guestProfile?.phone || '');
  const [email, setEmail] = useState(guestProfile?.email || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onSaveProfile({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-heading"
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

        <h2 id="auth-modal-heading" className="heading-lg" style={{ marginBottom: 'var(--s-2)', paddingRight: '44px' }}>
          {guestProfile ? 'Your guest profile' : 'Save your guest details'}
        </h2>
        <p className="text-muted text-sm" style={{ marginBottom: 'var(--s-6)' }}>
          Optional and never required to reserve. Saving your contact details pre-fills future
          bookings and concierge requests on this device.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 'var(--s-4)' }}>
          <div>
            <label htmlFor="auth-name" className="field-label">Full name</label>
            <input
              id="auth-name"
              required
              type="text"
              autoComplete="name"
              className="field-input"
              placeholder="Amaka Obi"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="auth-phone" className="field-label">Phone or WhatsApp number</label>
            <input
              id="auth-phone"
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
          <div>
            <label htmlFor="auth-email" className="field-label">Email address (optional)</label>
            <input
              id="auth-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className="field-input"
              placeholder="amaka@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gap: 'var(--s-2)', marginTop: 'var(--s-2)' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <UserCheck size={16} /> Save guest profile
            </button>
            {guestProfile && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%' }}
                onClick={() => {
                  onClearProfile();
                  onClose();
                }}
              >
                <LogOut size={15} /> Clear saved profile
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default AuthModal;
