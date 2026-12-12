import React, { useState } from 'react';
import { ShieldCheck, Check, MessageCircle, Zap, Send } from 'lucide-react';
import { ABUJA_DISTRICTS, submitPartnerProperty } from '../api/client';

const PartnerOnboarding: React.FC = () => {
  const [ownerName, setOwnerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyTitle, setPropertyTitle] = useState('');
  const [district, setDistrict] = useState('Jahi');
  const [address, setAddress] = useState('');
  const [propertyType, setPropertyType] = useState('apartment');
  const [bedrooms, setBedrooms] = useState(2);
  const [bathrooms, setBathrooms] = useState(2);
  const [maxGuests, setMaxGuests] = useState(4);
  const [nightlyPrice, setNightlyPrice] = useState('140000');
  const [has247Power, setHas247Power] = useState(true);
  const [hasWifi, setHasWifi] = useState(true);
  const [hasParking, setHasParking] = useState(true);
  const [hasPool, setHasPool] = useState(false);
  const [hasWater, setHasWater] = useState(true);
  const [powerSetup, setPowerSetup] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    property_id: string;
    verification_status: string;
    listing_status: string;
    message: string;
    whatsapp_url: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitPartnerProperty({
        owner_name: ownerName.trim(),
        company_name: companyName.trim() || undefined,
        email: email.trim(),
        phone: phone.trim(),
        property_title: propertyTitle.trim(),
        district,
        address: address.trim(),
        property_type: propertyType,
        bedrooms,
        bathrooms,
        max_guests: maxGuests,
        nightly_price: Number(nightlyPrice),
        has_247_power: has247Power,
        has_wifi: hasWifi,
        has_pool: hasPool,
        has_parking: hasParking,
        has_water: hasWater,
        power_setup_details: powerSetup.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send residence details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="container panel-enter" style={{ maxWidth: '1040px', paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
      <div style={{ marginBottom: 'var(--s-8)' }}>
        <h1 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
          List your Abuja residence with Halston
        </h1>
        <p className="body-measure text-muted">
          We partner with owners and property managers who maintain reliable homes. Every submission
          stays unpublished until our Abuja team walks the property and verifies utilities and host
          authority.
        </p>
      </div>

      {/* Onboarding sequence (no decorative 01/02/03) */}
      <div className="grid-3" style={{ marginBottom: 'var(--s-8)' }}>
        {[
          {
            title: 'Send residence details',
            desc: 'Share your address, bedroom count, utilities, and rate below. Everything starts privately as a draft.',
          },
          {
            title: 'On-site inspection',
            desc: 'A Halston inspector visits to test inverter switchover, measure Wi-Fi speed, and match photos to the rooms.',
          },
          {
            title: 'Published to Halston Match',
            desc: 'Once approved and published by our team, matching guests can reserve directly or through our concierge.',
          },
        ].map((s) => (
          <div key={s.title} className="surface-muted" style={{ padding: 'var(--s-6)' }}>
            <h2 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>{s.title}</h2>
            <p className="text-muted text-sm">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="surface" style={{ padding: 'var(--s-8)' }}>
        {result ? (
          <div>
            <span className="tag tag-verified" style={{ marginBottom: 'var(--s-3)' }}>
              <Check size={14} /> Saved as {result.verification_status} ({result.listing_status})
            </span>
            <h2 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
              Residence logged for inspection
            </h2>
            <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-6)' }}>
              {result.message}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}>
              <a
                href={result.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-lg"
              >
                <MessageCircle size={17} /> Schedule inspection on WhatsApp
              </a>
              <button type="button" className="btn btn-outline" onClick={() => setResult(null)}>
                Add another property
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 'var(--s-6)' }}>
            <h2 className="heading-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--s-2)' }}>
              <ShieldCheck size={22} /> Property submission form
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
                <label htmlFor="p-owner" className="field-label">Owner or manager name</label>
                <input
                  id="p-owner"
                  required
                  type="text"
                  autoComplete="name"
                  className="field-input"
                  placeholder="Ibrahim Musa"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-company" className="field-label">Company or portfolio name (optional)</label>
                <input
                  id="p-company"
                  type="text"
                  autoComplete="organization"
                  className="field-input"
                  placeholder="Guzape Heights Stays"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-email" className="field-label">Email address</label>
                <input
                  id="p-email"
                  required
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="field-input"
                  placeholder="owner@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-phone" className="field-label">Phone or WhatsApp number</label>
                <input
                  id="p-phone"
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
                <label htmlFor="p-title" className="field-label">Residence name</label>
                <input
                  id="p-title"
                  required
                  type="text"
                  className="field-input"
                  placeholder="Horizon 2-Bedroom, Jahi"
                  value={propertyTitle}
                  onChange={(e) => setPropertyTitle(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-district" className="field-label">Abuja district</label>
                <select
                  id="p-district"
                  className="field-select"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  {ABUJA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p-address" className="field-label">Street address (private until confirmed)</label>
                <input
                  id="p-address"
                  required
                  type="text"
                  className="field-input"
                  placeholder="Estate and street address for inspection"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-type" className="field-label">Property type</label>
                <select
                  id="p-type"
                  className="field-select"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                >
                  <option value="apartment">Apartment</option>
                  <option value="penthouse">Penthouse</option>
                  <option value="duplex">Duplex</option>
                  <option value="villa">Villa</option>
                  <option value="bungalow">Bungalow</option>
                </select>
              </div>
            </div>

            <div className="grid-4" style={{ gap: 'var(--s-4)' }}>
              <div>
                <label htmlFor="p-beds" className="field-label">Bedrooms</label>
                <input
                  id="p-beds"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={10}
                  className="field-input tabular-nums"
                  value={bedrooms}
                  onChange={(e) => setBedrooms(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="p-baths" className="field-label">Bathrooms</label>
                <input
                  id="p-baths"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={10}
                  step={0.5}
                  className="field-input tabular-nums"
                  value={bathrooms}
                  onChange={(e) => setBathrooms(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="p-guests" className="field-label">Max guests</label>
                <input
                  id="p-guests"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  className="field-input tabular-nums"
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="p-price" className="field-label">Nightly rate (₦)</label>
                <input
                  id="p-price"
                  required
                  type="number"
                  inputMode="numeric"
                  min={30000}
                  step={5000}
                  className="field-input tabular-nums"
                  value={nightlyPrice}
                  onChange={(e) => setNightlyPrice(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="field-label">Utilities and amenities</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                {[
                  { label: '24/7 backup power', val: has247Power, set: setHas247Power, icon: <Zap size={14} /> },
                  { label: 'High-speed Wi-Fi', val: hasWifi, set: setHasWifi },
                  { label: 'Private parking', val: hasParking, set: setHasParking },
                  { label: 'Swimming pool', val: hasPool, set: setHasPool },
                  { label: 'Reliable water', val: hasWater, set: setHasWater },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className={`chip ${item.val ? 'chip-active' : ''}`}
                    onClick={() => item.set(!item.val)}
                  >
                    {item.icon} {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
              <div>
                <label htmlFor="p-power" className="field-label">Power hardware details</label>
                <input
                  id="p-power"
                  type="text"
                  className="field-input"
                  placeholder="15KVA solar inverter and estate generator"
                  value={powerSetup}
                  onChange={(e) => setPowerSetup(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="p-notes" className="field-label">Additional notes (optional)</label>
                <input
                  id="p-notes"
                  type="text"
                  className="field-input"
                  placeholder="House rules, minimum stay, availability notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              <Send size={15} /> {submitting ? 'Sending residence…' : 'Request site verification'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

export default PartnerOnboarding;
