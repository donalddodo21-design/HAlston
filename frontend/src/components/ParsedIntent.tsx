import React, { useState } from 'react';
import {
  X,
  MapPin,
  Bed,
  Users,
  Calendar,
  Wallet,
  Zap,
  Car,
  Check,
  Plus,
  Edit3,
  ArrowLeft,
  ArrowRight,
  Send,
  AlertCircle,
} from 'lucide-react';
import {
  ABUJA_DISTRICTS,
  formatAmenity,
  formatNaira,
  formatShortDate,
  getDefaultWeekendDates,
  parsePrompt,
} from '../api/client';
import type { ParsedIntentData } from '../types/halston';

interface ParsedIntentProps {
  rawPrompt: string;
  initialParsed: ParsedIntentData;
  initialMissingFields: string[];
  initialClarificationPrompt?: string | null;
  onBack: () => void;
  onConfirm: (finalParsed: ParsedIntentData) => void;
  isMatching?: boolean;
}

const TOGGLEABLE_AMENITIES = [
  { key: 'parking', label: 'Parking' },
  { key: 'pool', label: 'Swimming pool' },
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'workspace', label: 'Workspace' },
  { key: 'gym', label: 'Gym' },
  { key: 'security', label: 'Estate security' },
];

const ParsedIntent: React.FC<ParsedIntentProps> = ({
  rawPrompt,
  initialParsed,
  initialMissingFields,
  initialClarificationPrompt,
  onBack,
  onConfirm,
  isMatching = false,
}) => {
  const [parsed, setParsed] = useState<ParsedIntentData>(initialParsed);
  const [missingFields, setMissingFields] = useState<string[]>(initialMissingFields);
  const [clarificationPrompt, setClarificationPrompt] = useState<string | null>(
    initialClarificationPrompt || null
  );
  const [showEditor, setShowEditor] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [isClarifying, setIsClarifying] = useState(false);

  const recomputeMissing = (next: ParsedIntentData): string[] => {
    const missing: string[] = [];
    const hasLoc =
      next.location.required.length > 0 ||
      next.location.preferred.length > 0 ||
      next.location.flexibility === 'anywhere';
    if (!hasLoc) missing.push('location');
    const hasDates = Boolean(next.check_in && next.check_out) || next.dates_flexible;
    if (!hasDates) missing.push('dates');
    return missing;
  };

  const updateParsed = (updater: (prev: ParsedIntentData) => ParsedIntentData) => {
    setParsed((prev) => {
      const next = updater(prev);
      const nextMissing = recomputeMissing(next);
      setMissingFields(nextMissing);
      if (nextMissing.length === 0) {
        setClarificationPrompt(null);
      }
      return next;
    });
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpText.trim() || isClarifying) return;
    setIsClarifying(true);
    try {
      const res = await parsePrompt(followUpText.trim(), {
        context: parsed,
        parseOnly: true,
      });
      const updated = res.parsed || res.parsed_so_far;
      if (updated) {
        setParsed(updated);
        setMissingFields(res.missing_fields || recomputeMissing(updated));
        setClarificationPrompt(res.clarification_prompt || null);
      }
      setFollowUpText('');
    } finally {
      setIsClarifying(false);
    }
  };

  const toggleAmenity = (key: string) => {
    updateParsed((prev) => {
      const inReq = prev.required_amenities.includes(key);
      const inPref = prev.preferred_amenities.includes(key);
      if (inReq || inPref) {
        return {
          ...prev,
          required_amenities: prev.required_amenities.filter((a) => a !== key),
          preferred_amenities: prev.preferred_amenities.filter((a) => a !== key),
        };
      }
      return {
        ...prev,
        preferred_amenities: [...prev.preferred_amenities, key],
      };
    });
  };

  const togglePower = () => {
    updateParsed((prev) => {
      const has = prev.required_utilities.includes('power');
      return {
        ...prev,
        required_utilities: has
          ? prev.required_utilities.filter((u) => u !== 'power')
          : [...prev.required_utilities, 'power'],
      };
    });
  };

  const setQuickDates = (mode: 'this_weekend' | 'next_weekend' | 'flexible') => {
    if (mode === 'flexible') {
      updateParsed((prev) => ({
        ...prev,
        check_in: null,
        check_out: null,
        dates_flexible: true,
        dates_raw: 'Flexible dates',
      }));
      return;
    }
    const base = getDefaultWeekendDates();
    if (mode === 'this_weekend') {
      updateParsed((prev) => ({
        ...prev,
        check_in: base.check_in,
        check_out: base.check_out,
        dates_flexible: false,
        dates_raw: 'This weekend',
      }));
      return;
    }
    const add7 = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(y, m - 1, d + 7);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    };
    updateParsed((prev) => ({
      ...prev,
      check_in: add7(base.check_in),
      check_out: add7(base.check_out),
      dates_flexible: false,
      dates_raw: 'Next weekend',
    }));
  };

  const allLocations = Array.from(
    new Set([...parsed.location.required, ...parsed.location.preferred])
  );
  const allAmenities = Array.from(
    new Set([...parsed.required_amenities, ...parsed.preferred_amenities])
  );

  return (
    <section className="container-narrow panel-enter" style={{ paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
      <button
        type="button"
        onClick={onBack}
        className="btn btn-ghost btn-sm"
        style={{ paddingLeft: 0, marginBottom: 'var(--s-6)' }}
      >
        <ArrowLeft size={16} /> Back to home
      </button>

      <div style={{ marginBottom: 'var(--s-8)' }}>
        <h1 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
          Got it. Here is what we understood.
        </h1>
        {rawPrompt && (
          <p className="body-measure text-muted" style={{ fontStyle: 'italic' }}>
            “{rawPrompt}”
          </p>
        )}
      </div>

      {/* Interactive Criteria Panel */}
      <div className="surface" style={{ padding: 'var(--s-8)', marginBottom: 'var(--s-6)' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-3)',
            marginBottom: 'var(--s-4)',
          }}
        >
          <h2 className="heading-md">Your stay requirements</h2>
          <button
            type="button"
            onClick={() => setShowEditor((s) => !s)}
            className="btn btn-ghost btn-sm"
          >
            <Edit3 size={15} /> {showEditor ? 'Done editing' : 'Edit requirements'}
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
          {allLocations.map((loc) => (
            <span key={loc} className="chip" style={{ cursor: 'default' }}>
              <MapPin size={15} />
              {loc}
              {parsed.location.flexibility === 'nearby_ok' ? ' or nearby' : ''}
              <button
                type="button"
                aria-label={`Remove ${loc}`}
                onClick={() =>
                  updateParsed((prev) => ({
                    ...prev,
                    location: {
                      ...prev.location,
                      required: prev.location.required.filter((d) => d !== loc),
                      preferred: prev.location.preferred.filter((d) => d !== loc),
                    },
                  }))
                }
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          ))}

          {parsed.location.alternatives.map((alt) => (
            <span key={`alt-${alt}`} className="chip" style={{ borderStyle: 'dashed', cursor: 'default' }}>
              <MapPin size={15} className="text-muted" />
              or {alt}
              <button
                type="button"
                aria-label={`Remove ${alt}`}
                onClick={() =>
                  updateParsed((prev) => ({
                    ...prev,
                    location: {
                      ...prev.location,
                      alternatives: prev.location.alternatives.filter((d) => d !== alt),
                    },
                  }))
                }
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          ))}

          {allLocations.length === 0 && parsed.location.flexibility === 'anywhere' && (
            <span className="chip" style={{ cursor: 'default' }}>
              <MapPin size={15} /> Anywhere in Abuja
            </span>
          )}

          {parsed.bedrooms != null && (
            <span className="chip tabular-nums" style={{ cursor: 'default' }}>
              <Bed size={15} />
              {parsed.bedroom_constraint === 'minimum' ? 'At least ' : ''}
              {parsed.bedrooms} bedroom{parsed.bedrooms === 1 ? '' : 's'}
              {parsed.bedroom_constraint === 'flexible' ? '+' : ''}
              <button
                type="button"
                aria-label="Remove bedrooms"
                onClick={() => updateParsed((prev) => ({ ...prev, bedrooms: null }))}
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          )}

          {parsed.guests != null && (
            <span className="chip tabular-nums" style={{ cursor: 'default' }}>
              <Users size={15} />
              {parsed.guests} guest{parsed.guests === 1 ? '' : 's'}
              <button
                type="button"
                aria-label="Remove guests"
                onClick={() => updateParsed((prev) => ({ ...prev, guests: null }))}
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          )}

          {(parsed.check_in && parsed.check_out) || parsed.dates_flexible ? (
            <span className="chip tabular-nums" style={{ cursor: 'default' }}>
              <Calendar size={15} />
              {parsed.check_in && parsed.check_out
                ? `${formatShortDate(parsed.check_in)} to ${formatShortDate(parsed.check_out)}`
                : 'Flexible dates'}
              <button
                type="button"
                aria-label="Remove dates"
                onClick={() =>
                  updateParsed((prev) => ({
                    ...prev,
                    check_in: null,
                    check_out: null,
                    dates_flexible: false,
                    dates_raw: '',
                  }))
                }
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          ) : null}

          {parsed.budget_max != null && (
            <span className="chip tabular-nums" style={{ cursor: 'default' }}>
              <Wallet size={15} />
              Up to {formatNaira(parsed.budget_max)}
              {parsed.budget_period === 'total_stay' ? ' total' : '/night'}
              <button
                type="button"
                aria-label="Remove budget"
                onClick={() => updateParsed((prev) => ({ ...prev, budget_max: null }))}
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          )}

          {parsed.required_utilities.map((ut) => (
            <span key={ut} className="chip" style={{ cursor: 'default' }}>
              <Zap size={15} className="text-verified" />
              {formatAmenity(ut)}
              <button
                type="button"
                aria-label={`Remove ${ut}`}
                onClick={() =>
                  updateParsed((prev) => ({
                    ...prev,
                    required_utilities: prev.required_utilities.filter((u) => u !== ut),
                  }))
                }
                style={chipCloseStyle}
              >
                <X size={14} />
              </button>
            </span>
          ))}

          {allAmenities.map((am) => {
            const isReq = parsed.required_amenities.includes(am);
            return (
              <span key={am} className="chip" style={{ cursor: 'default' }}>
                {am === 'parking' ? <Car size={15} /> : <Check size={15} />}
                {formatAmenity(am)}
                {isReq ? ' (required)' : ''}
                <button
                  type="button"
                  aria-label={`Remove ${am}`}
                  onClick={() => toggleAmenity(am)}
                  style={chipCloseStyle}
                >
                  <X size={14} />
                </button>
              </span>
            );
          })}

          <button
            type="button"
            className="chip"
            onClick={() => setShowEditor((s) => !s)}
            style={{ borderStyle: 'dashed', color: 'var(--text-muted)' }}
          >
            <Plus size={15} /> Add or adjust
          </button>
        </div>

        {parsed.special_requests && (
          <div className="surface-muted text-sm" style={{ marginTop: 'var(--s-4)', padding: 'var(--s-3) var(--s-4)' }}>
            <strong>Note captured:</strong> {parsed.special_requests}
          </div>
        )}

        {/* Inline Structured Editor */}
        {showEditor && (
          <div style={{ marginTop: 'var(--s-8)', paddingTop: 'var(--s-6)', borderTop: '1px solid var(--line)' }}>
            <div className="grid-2" style={{ gap: 'var(--s-4)', marginBottom: 'var(--s-4)' }}>
              <div>
                <label htmlFor="edit-district" className="field-label">Abuja district</label>
                <select
                  id="edit-district"
                  className="field-select"
                  value={allLocations[0] || (parsed.location.flexibility === 'anywhere' ? 'ANYWHERE' : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateParsed((prev) => ({
                      ...prev,
                      location:
                        val === 'ANYWHERE'
                          ? { required: [], preferred: [], alternatives: [], flexibility: 'anywhere' }
                          : val
                          ? {
                              required: [],
                              preferred: [val],
                              alternatives: prev.location.alternatives.filter((a) => a !== val),
                              flexibility: 'exact',
                            }
                          : { required: [], preferred: [], alternatives: [], flexibility: 'exact' },
                    }));
                  }}
                >
                  <option value="">Select neighbourhood</option>
                  <option value="ANYWHERE">Anywhere in Abuja</option>
                  {ABUJA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-budget" className="field-label">Maximum rate (₦ per night)</label>
                <input
                  id="edit-budget"
                  type="number"
                  inputMode="numeric"
                  step={10000}
                  min={50000}
                  className="field-input tabular-nums"
                  placeholder="150000"
                  value={parsed.budget_max ?? ''}
                  onChange={(e) =>
                    updateParsed((prev) => ({
                      ...prev,
                      budget_max: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                />
              </div>

              <div>
                <label htmlFor="edit-beds" className="field-label">Bedrooms</label>
                <select
                  id="edit-beds"
                  className="field-select"
                  value={parsed.bedrooms ?? ''}
                  onChange={(e) =>
                    updateParsed((prev) => ({
                      ...prev,
                      bedrooms: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                >
                  <option value="">Any size</option>
                  <option value="1">1 bedroom</option>
                  <option value="2">2 bedrooms</option>
                  <option value="3">3 bedrooms</option>
                  <option value="4">4 bedrooms</option>
                </select>
              </div>

              <div>
                <label htmlFor="edit-guests" className="field-label">Guests</label>
                <input
                  id="edit-guests"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  className="field-input tabular-nums"
                  placeholder="4"
                  value={parsed.guests ?? ''}
                  onChange={(e) =>
                    updateParsed((prev) => ({
                      ...prev,
                      guests: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                />
              </div>

              <div>
                <label htmlFor="edit-checkin" className="field-label">Check-in</label>
                <input
                  id="edit-checkin"
                  type="date"
                  className="field-input tabular-nums"
                  value={parsed.check_in || ''}
                  onChange={(e) =>
                    updateParsed((prev) => ({
                      ...prev,
                      check_in: e.target.value || null,
                      dates_flexible: false,
                    }))
                  }
                />
              </div>

              <div>
                <label htmlFor="edit-checkout" className="field-label">Check-out</label>
                <input
                  id="edit-checkout"
                  type="date"
                  className="field-input tabular-nums"
                  value={parsed.check_out || ''}
                  min={parsed.check_in || undefined}
                  onChange={(e) =>
                    updateParsed((prev) => ({
                      ...prev,
                      check_out: e.target.value || null,
                      dates_flexible: false,
                    }))
                  }
                />
              </div>
            </div>

            <div>
              <div className="field-label">Amenities and backup utilities</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                <button
                  type="button"
                  onClick={togglePower}
                  className={`chip ${parsed.required_utilities.includes('power') ? 'chip-active' : ''}`}
                >
                  <Zap size={14} /> 24/7 backup power
                </button>
                {TOGGLEABLE_AMENITIES.map((am) => {
                  const active = allAmenities.includes(am.key);
                  return (
                    <button
                      key={am.key}
                      type="button"
                      onClick={() => toggleAmenity(am.key)}
                      className={`chip ${active ? 'chip-active' : ''}`}
                    >
                      {am.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Missing-Info Clarification Card */}
      {missingFields.length > 0 && (
        <div className="surface-muted" style={{ padding: 'var(--s-6)', marginBottom: 'var(--s-8)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', marginBottom: 'var(--s-2)' }}>
            <AlertCircle size={18} className="text-caution" />
            <h3 className="heading-md">One quick detail makes the match accurate</h3>
          </div>
          <p className="body-measure text-sm text-muted" style={{ marginBottom: 'var(--s-4)' }}>
            {clarificationPrompt || 'Pick the missing detail below or answer in your own words.'}
          </p>

          {missingFields.includes('location') && (
            <div style={{ marginBottom: 'var(--s-4)' }}>
              <div className="field-label">Where in Abuja?</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                {['Jahi', 'Jabi', 'Wuse 2', 'Maitama', 'Garki', 'Asokoro'].map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    className="chip"
                    onClick={() =>
                      updateParsed((prev) => ({
                        ...prev,
                        location: {
                          required: [],
                          preferred: [dist],
                          alternatives: [],
                          flexibility: 'exact',
                        },
                      }))
                    }
                  >
                    {dist}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip"
                  onClick={() =>
                    updateParsed((prev) => ({
                      ...prev,
                      location: {
                        required: [],
                        preferred: [],
                        alternatives: [],
                        flexibility: 'anywhere',
                      },
                    }))
                  }
                >
                  Anywhere in Abuja
                </button>
              </div>
            </div>
          )}

          {missingFields.includes('dates') && (
            <div style={{ marginBottom: 'var(--s-4)' }}>
              <div className="field-label">When are you staying?</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                <button type="button" className="chip" onClick={() => setQuickDates('this_weekend')}>
                  This weekend
                </button>
                <button type="button" className="chip" onClick={() => setQuickDates('next_weekend')}>
                  Next weekend
                </button>
                <button type="button" className="chip" onClick={() => setQuickDates('flexible')}>
                  Flexible dates
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleFollowUpSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)', marginTop: 'var(--s-3)' }}>
            <label htmlFor="clarification-reply" className="field-label" style={{ width: '100%', marginBottom: 0 }}>
              Or reply naturally
            </label>
            <input
              id="clarification-reply"
              type="text"
              className="field-input"
              style={{ flex: '1 1 240px' }}
              placeholder="Next weekend in Maitama under 180k"
              value={followUpText}
              onChange={(e) => setFollowUpText(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-outline"
              disabled={!followUpText.trim() || isClarifying}
            >
              <Send size={15} /> {isClarifying ? 'Updating…' : 'Apply reply'}
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={isMatching}
          onClick={() => onConfirm(parsed)}
        >
          {isMatching ? 'Matching inventory…' : 'Show matching stays'}
          <ArrowRight size={16} />
        </button>
        <button type="button" className="btn btn-outline btn-lg" onClick={() => setShowEditor((s) => !s)}>
          {showEditor ? 'Hide editor' : 'Adjust requirements'}
        </button>
      </div>
    </section>
  );
};

const chipCloseStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  padding: '4px',
  marginLeft: '2px',
  color: 'var(--text-muted)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
};

export default ParsedIntent;
