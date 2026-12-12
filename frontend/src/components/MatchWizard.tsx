import React, { useState } from 'react';
import { ArrowRight, Minus, Plus, Zap } from 'lucide-react';
import { ABUJA_DISTRICTS, getDefaultWeekendDates } from '../api/client';
import type { ParsedIntentData } from '../types/halston';

interface MatchWizardProps {
  onSubmitMatch: (parsed: ParsedIntentData) => void;
  isSubmitting?: boolean;
}

const BUDGET_OPTIONS = [
  { label: 'Up to ₦120,000', value: 120000 },
  { label: 'Up to ₦150,000', value: 150000 },
  { label: 'Up to ₦200,000', value: 200000 },
  { label: 'Up to ₦300,000', value: 300000 },
  { label: 'No ceiling', value: null },
];

const AMENITY_OPTIONS = [
  { key: 'power', label: '24/7 backup power', isUtility: true },
  { key: 'parking', label: 'Private parking', isUtility: false },
  { key: 'wifi', label: 'High-speed Wi-Fi', isUtility: false },
  { key: 'pool', label: 'Swimming pool', isUtility: false },
  { key: 'workspace', label: 'Workspace', isUtility: false },
  { key: 'security', label: 'Estate security', isUtility: false },
  { key: 'gym', label: 'Gym', isUtility: false },
  { key: 'kitchen', label: 'Full kitchen', isUtility: false },
];

const MatchWizard: React.FC<MatchWizardProps> = ({ onSubmitMatch, isSubmitting = false }) => {
  const defaultWeekend = getDefaultWeekendDates();
  const [district, setDistrict] = useState<string>('Jahi');
  const [allowNearby, setAllowNearby] = useState<boolean>(true);
  const [checkIn, setCheckIn] = useState<string>(defaultWeekend.check_in);
  const [checkOut, setCheckOut] = useState<string>(defaultWeekend.check_out);
  const [flexibleDates, setFlexibleDates] = useState<boolean>(false);
  const [guests, setGuests] = useState<number>(2);
  const [bedrooms, setBedrooms] = useState<number | null>(2);
  const [maxBudget, setMaxBudget] = useState<number | null>(150000);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(['power', 'parking']);
  const [notes, setNotes] = useState<string>('');

  const toggleItem = (key: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const requiredUtilities = selectedAmenities.filter((k) => k === 'power');
    const chosenAmenities = selectedAmenities.filter((k) => k !== 'power');

    const parsed: ParsedIntentData = {
      location:
        district === 'Anywhere'
          ? { required: [], preferred: [], alternatives: [], flexibility: 'anywhere' }
          : {
              required: [],
              preferred: [district],
              alternatives: [],
              flexibility: allowNearby ? 'nearby_ok' : 'exact',
            },
      bedrooms,
      bedroom_constraint: bedrooms === 4 ? 'minimum' : 'exact',
      guests,
      property_type: null,
      check_in: flexibleDates ? null : checkIn || null,
      check_out: flexibleDates ? null : checkOut || null,
      dates_flexible: flexibleDates,
      dates_raw: flexibleDates ? 'Flexible dates' : `${checkIn} to ${checkOut}`,
      budget_max: maxBudget,
      budget_period: 'per_night',
      required_amenities: chosenAmenities.includes('parking') ? ['parking'] : [],
      preferred_amenities: chosenAmenities.filter((a) => a !== 'parking'),
      required_utilities: requiredUtilities,
      excluded_features: [],
      experience_preferences: [],
      special_requests: notes.trim() || null,
      needs_clarification: false,
      clarification_reason: null,
    };

    onSubmitMatch(parsed);
  };

  return (
    <section className="container-narrow panel-enter" style={{ paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
      <div style={{ marginBottom: 'var(--s-8)' }}>
        <h1 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
          Halston Match
        </h1>
        <p className="body-measure text-muted">
          Choose your Abuja neighbourhood, dates, and requirements. We score every verified
          residence and show why each option fits.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="surface" style={{ padding: 'var(--s-8)', display: 'grid', gap: 'var(--s-8)' }}>
        {/* Location */}
        <div>
          <div className="field-label">Where in Abuja are you staying?</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)', marginBottom: 'var(--s-3)' }}>
            {[...ABUJA_DISTRICTS.slice(0, 6), 'Anywhere'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDistrict(d)}
                className={`chip ${district === d ? 'chip-active' : ''}`}
              >
                {d}
              </button>
            ))}
          </div>
          {district !== 'Anywhere' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--s-2)',
                minHeight: '44px',
                fontSize: '0.9375rem',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={allowNearby}
                onChange={(e) => setAllowNearby(e.target.checked)}
              />
              Include nearby neighbourhoods if a stronger match is available
            </label>
          )}
        </div>

        {/* Dates */}
        <div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--s-2)',
              marginBottom: 'var(--s-3)',
            }}
          >
            <span className="field-label" style={{ marginBottom: 0 }}>
              When are you staying?
            </span>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--s-2)',
                minHeight: '44px',
                fontSize: '0.875rem',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={flexibleDates}
                onChange={(e) => setFlexibleDates(e.target.checked)}
              />
              Flexible on dates
            </label>
          </div>
          {!flexibleDates && (
            <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
              <div>
                <label htmlFor="wizard-checkin" className="field-label">
                  Check-in
                </label>
                <input
                  id="wizard-checkin"
                  type="date"
                  className="field-input tabular-nums"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="wizard-checkout" className="field-label">
                  Check-out
                </label>
                <input
                  id="wizard-checkout"
                  type="date"
                  className="field-input tabular-nums"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  required
                />
              </div>
            </div>
          )}
        </div>

        {/* Guests & Bedrooms */}
        <div className="grid-2" style={{ gap: 'var(--s-6)' }}>
          <div>
            <div className="field-label">Guests</div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--s-4)',
                padding: '4px 8px',
                border: '1px solid var(--line-strong)',
                borderRadius: 'var(--r-sm)',
              }}
            >
              <button
                type="button"
                aria-label="Decrease guests"
                className="btn btn-ghost btn-sm"
                style={{ minWidth: '44px', padding: 0 }}
                onClick={() => setGuests((g) => Math.max(1, g - 1))}
              >
                <Minus size={16} />
              </button>
              <span className="tabular-nums" style={{ fontWeight: 600, minWidth: '28px', textAlign: 'center' }}>
                {guests}
              </span>
              <button
                type="button"
                aria-label="Increase guests"
                className="btn btn-ghost btn-sm"
                style={{ minWidth: '44px', padding: 0 }}
                onClick={() => setGuests((g) => Math.min(16, g + 1))}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          <div>
            <div className="field-label">Bedrooms</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
              {[
                { label: 'Any', val: null },
                { label: '1', val: 1 },
                { label: '2', val: 2 },
                { label: '3', val: 3 },
                { label: '4+', val: 4 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => setBedrooms(b.val)}
                  className={`chip tabular-nums ${bedrooms === b.val ? 'chip-active' : ''}`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Budget */}
        <div>
          <div className="field-label">Nightly rate ceiling</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
            {BUDGET_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setMaxBudget(opt.value)}
                className={`chip tabular-nums ${maxBudget === opt.value ? 'chip-active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Preferences */}
        <div>
          <div className="field-label">Utilities and amenities</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
            {AMENITY_OPTIONS.map((am) => (
              <button
                key={am.key}
                type="button"
                onClick={() => toggleItem(am.key)}
                className={`chip ${selectedAmenities.includes(am.key) ? 'chip-active' : ''}`}
              >
                {am.isUtility && <Zap size={14} />}
                {am.label}
              </button>
            ))}
          </div>
        </div>

        {/* Special Note */}
        <div>
          <label htmlFor="wizard-notes" className="field-label">
            Additional notes (optional)
          </label>
          <input
            id="wizard-notes"
            type="text"
            className="field-input"
            placeholder="Ground floor access, quiet desk, near a wedding venue"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div>
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Matching verified inventory…' : 'Find my stay'}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </section>
  );
};

export default MatchWizard;
