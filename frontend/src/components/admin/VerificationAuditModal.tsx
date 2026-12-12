import React, { useState } from 'react';
import { X, ShieldCheck, Zap, Wifi, Lock, Phone, Mail, Check, AlertTriangle } from 'lucide-react';
import { verifyAdminProperty } from '../../api/adminClient';
import type { AdminAgentItem, AdminPropertyItem } from '../../api/adminClient';
import { formatNaira } from '../../api/client';

interface VerificationAuditModalProps {
  pin: string;
  property: AdminPropertyItem;
  agents: AdminAgentItem[];
  onClose: () => void;
  onSuccess: () => void;
}

const VerificationAuditModal: React.FC<VerificationAuditModalProps> = ({
  pin,
  property,
  agents,
  onClose,
  onSuccess,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [agentId, setAgentId] = useState(agents[0]?.id || '');
  const [visitDate, setVisitDate] = useState(today);
  const [outcome, setOutcome] = useState<'approved' | 'needs_revisit' | 'rejected'>('approved');
  const [powerVerified, setPowerVerified] = useState(property.has_247_power);
  const [wifiSpeed, setWifiSpeed] = useState(
    property.latest_verification?.wifi_speed_mbps
      ? String(property.latest_verification.wifi_speed_mbps)
      : '120'
  );
  const [securityRating, setSecurityRating] = useState(
    property.latest_verification?.security_rating || 5
  );
  const [notes, setNotes] = useState('');
  const [publishImmediately, setPublishImmediately] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await verifyAdminProperty(pin, property.id, {
        agent_id: agentId || undefined,
        visit_date: visitDate,
        outcome,
        power_verified: powerVerified,
        wifi_speed_mbps: wifiSpeed ? Number(wifiSpeed) : null,
        security_rating: securityRating,
        general_notes: notes.trim() || undefined,
        publish_immediately: outcome === 'approved' && publishImmediately,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save verification report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-heading"
        style={{ maxWidth: '900px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close audit modal"
          className="btn btn-ghost btn-sm"
          style={{ position: 'absolute', top: 'var(--s-4)', right: 'var(--s-4)', minWidth: '44px', padding: 0 }}
        >
          <X size={20} />
        </button>

        <h2 id="audit-heading" className="heading-xl" style={{ marginBottom: 'var(--s-6)', paddingRight: '44px' }}>
          Inspection audit: {property.title}
        </h2>

        <div className="grid-2" style={{ gap: 'var(--s-8)', alignItems: 'start' }}>
          {/* Left Column: Residence Profile & Partner Contact */}
          <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
            {property.cover_image_url && (
              <img
                src={property.cover_image_url}
                alt={property.title}
                width={420}
                height={262}
                style={{
                  width: '100%',
                  aspectRatio: '16 / 10',
                  objectFit: 'cover',
                  borderRadius: 'var(--r-sm)',
                }}
              />
            )}

            <div className="surface-muted text-sm" style={{ padding: 'var(--s-4)', display: 'grid', gap: 'var(--s-2)' }}>
              <div style={{ fontWeight: 600 }}>Residence profile</div>
              <div>
                <strong>Address (admin only):</strong> {property.address}
              </div>
              <div className="tabular-nums">
                <strong>Layout:</strong> {property.district}, {property.bedrooms} bedrooms,{' '}
                {property.bathrooms} baths, up to {property.max_guests} guests
              </div>
              <div className="tabular-nums">
                <strong>Base rate:</strong> {formatNaira(property.base_price_per_night)} per night
              </div>
              <div>
                <strong>Power hardware:</strong> {property.power_setup_details || 'Not specified'}
              </div>
            </div>

            {property.partner && (
              <div className="surface text-sm" style={{ padding: 'var(--s-4)', display: 'grid', gap: 'var(--s-2)' }}>
                <div style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Lock size={14} className="text-caution" /> Partner contact (internal only)
                </div>
                <div>
                  {property.partner.name}
                  {property.partner.company ? ` (${property.partner.company})` : ''}
                </div>
                <div className="text-muted tabular-nums" style={{ display: 'flex', gap: 'var(--s-4)', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={13} /> {property.partner.phone}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Mail size={13} /> {property.partner.email}
                  </span>
                </div>
              </div>
            )}

            {property.latest_verification && (
              <div className="surface text-sm" style={{ padding: 'var(--s-4)', display: 'grid', gap: 'var(--s-2)' }}>
                <div className="tabular-nums" style={{ fontWeight: 600 }}>
                  Previous inspection ({property.latest_verification.visit_date})
                </div>
                <div className="text-muted">
                  Inspector: {property.latest_verification.agent_name}. Outcome:{' '}
                  {property.latest_verification.outcome}.
                </div>
                {property.latest_verification.general_notes && (
                  <p className="text-muted" style={{ fontStyle: 'italic' }}>
                    “{property.latest_verification.general_notes}”
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Audit Report & Separate Publish Toggle */}
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 'var(--s-4)' }}>
            {error && (
              <div
                role="alert"
                style={{
                  padding: 'var(--s-3)',
                  borderRadius: 'var(--r-sm)',
                  background: 'var(--danger-bg)',
                  color: 'var(--danger)',
                  fontSize: '0.875rem',
                }}
              >
                {error}
              </div>
            )}

            <div className="grid-2" style={{ gap: 'var(--s-3)' }}>
              <div>
                <label htmlFor="audit-agent" className="field-label">Visiting agent</label>
                <select
                  id="audit-agent"
                  className="field-select"
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value)}
                >
                  <option value="">Unassigned inspector</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="audit-date" className="field-label">Visit date</label>
                <input
                  id="audit-date"
                  required
                  type="date"
                  className="field-input tabular-nums"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2" style={{ gap: 'var(--s-3)' }}>
              <div>
                <label htmlFor="audit-wifi" className="field-label">
                  <Wifi size={14} style={{ verticalAlign: 'text-bottom', marginRight: '4px' }} />
                  Wi-Fi speed (Mbps)
                </label>
                <input
                  id="audit-wifi"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="field-input tabular-nums"
                  placeholder="150"
                  value={wifiSpeed}
                  onChange={(e) => setWifiSpeed(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="audit-sec" className="field-label">Security rating</label>
                <select
                  id="audit-sec"
                  className="field-select tabular-nums"
                  value={securityRating}
                  onChange={(e) => setSecurityRating(Number(e.target.value))}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} out of 5</option>
                  ))}
                </select>
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--s-3)',
                minHeight: '44px',
                padding: 'var(--s-3)',
                borderRadius: 'var(--r-sm)',
                border: '1px solid var(--line-strong)',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              <input
                type="checkbox"
                checked={powerVerified}
                onChange={(e) => setPowerVerified(e.target.checked)}
              />
              <Zap size={15} className="text-verified" />
              Backup power and inverter switchover tested on site
            </label>

            <div>
              <label htmlFor="audit-notes" className="field-label">Inspector notes (internal only)</label>
              <textarea
                id="audit-notes"
                rows={3}
                className="field-textarea"
                placeholder="AC tested, photos match rooms, gate security confirmed"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div>
              <div className="field-label">Verification outcome</div>
              <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                {[
                  { key: 'approved' as const, label: 'Approved', icon: <Check size={14} /> },
                  { key: 'needs_revisit' as const, label: 'Needs revisit', icon: <AlertTriangle size={14} /> },
                  { key: 'rejected' as const, label: 'Rejected', icon: <X size={14} /> },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setOutcome(opt.key);
                      if (opt.key !== 'approved') setPublishImmediately(false);
                    }}
                    className={`chip ${outcome === opt.key ? 'chip-active' : ''}`}
                  >
                    {opt.icon} {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="surface-muted" style={{ padding: 'var(--s-4)', opacity: outcome === 'approved' ? 1 : 0.55 }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--s-3)',
                  cursor: outcome === 'approved' ? 'pointer' : 'not-allowed',
                  fontSize: '0.875rem',
                }}
              >
                <input
                  type="checkbox"
                  disabled={outcome !== 'approved'}
                  checked={outcome === 'approved' && publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  <strong style={{ display: 'block' }}>Publish immediately to Match and Discover</strong>
                  <span className="text-muted">
                    Leave unchecked to mark verification approved while keeping the listing private.
                  </span>
                </span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              <ShieldCheck size={16} />
              {submitting ? 'Saving audit…' : 'Confirm verification audit'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default VerificationAuditModal;
