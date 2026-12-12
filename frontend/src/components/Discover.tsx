import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Bed,
  Users,
  ShieldCheck,
  Star,
  Zap,
  Wifi,
  Car,
  Waves,
  Search,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { fetchProperties, formatNaira } from '../api/client';
import type { PropertySummary } from '../types/halston';

interface DiscoverProps {
  initialDistrict?: string;
  onSelectProperty: (propertyId: string) => void;
  onSwitchToMatch: () => void;
}

const Discover: React.FC<DiscoverProps> = ({
  initialDistrict = 'All',
  onSelectProperty,
  onSwitchToMatch,
}) => {
  const [district, setDistrict] = useState<string>(initialDistrict);
  const [bedrooms, setBedrooms] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [sort, setSort] = useState<string>('recommended');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [districts, setDistricts] = useState<string[]>([]);
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDistrict(initialDistrict);
  }, [initialDistrict]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchProperties({
      district,
      bedrooms,
      max_price: maxPrice,
      amenities,
      sort,
      q: searchQuery.trim() || undefined,
    })
      .then((res) => {
        if (!active) return;
        setProperties(res.properties);
        setDistricts(res.districts);
      })
      .catch(() => {
        if (!active) return;
        setError('Could not load verified residences. Check that the backend server is running.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [district, bedrooms, maxPrice, amenities, sort, searchQuery]);

  const toggleAmenity = (tag: string) => {
    setAmenities((prev) =>
      prev.includes(tag) ? prev.filter((a) => a !== tag) : [...prev, tag]
    );
  };

  const resetFilters = () => {
    setDistrict('All');
    setBedrooms(null);
    setMaxPrice(null);
    setAmenities([]);
    setSort('recommended');
    setSearchQuery('');
  };

  const hasActiveFilters =
    district !== 'All' ||
    bedrooms !== null ||
    maxPrice !== null ||
    amenities.length > 0 ||
    Boolean(searchQuery.trim());

  return (
    <section className="container panel-enter" style={{ paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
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
          <h1 className="heading-xl" style={{ marginBottom: 'var(--s-2)' }}>
            Explore verified Abuja stays
          </h1>
          <p className="body-measure text-muted">
            Every residence listed below passed Halston’s on-site inspection for backup power,
            internet speed, running water, and security.
          </p>
        </div>

        <button type="button" className="btn btn-outline btn-sm" onClick={onSwitchToMatch}>
          <SlidersHorizontal size={15} /> Let Halston match for you
        </button>
      </div>

      {/* Filter Panel */}
      <div className="surface-muted" style={{ padding: 'var(--s-6)', marginBottom: 'var(--s-8)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)', marginBottom: 'var(--s-4)' }}>
          {['All', ...districts].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDistrict(d)}
              className={`chip ${district === d ? 'chip-active' : ''}`}
            >
              {d === 'All' ? 'All Abuja' : d}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 'var(--s-3)',
            marginBottom: 'var(--s-4)',
          }}
        >
          <div>
            <label htmlFor="discover-search" className="field-label">Search</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="discover-search"
                type="search"
                className="field-input"
                style={{ paddingLeft: '38px' }}
                placeholder="Residence name or area"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="discover-beds" className="field-label">Bedrooms</label>
            <select
              id="discover-beds"
              className="field-select"
              value={bedrooms ?? ''}
              onChange={(e) => setBedrooms(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Any bedrooms</option>
              <option value="1">1 bedroom</option>
              <option value="2">2 bedrooms</option>
              <option value="3">3 bedrooms</option>
              <option value="4">4+ bedrooms</option>
            </select>
          </div>

          <div>
            <label htmlFor="discover-price" className="field-label">Maximum rate</label>
            <select
              id="discover-price"
              className="field-select tabular-nums"
              value={maxPrice ?? ''}
              onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Any nightly rate</option>
              <option value="120000">Up to ₦120,000</option>
              <option value="150000">Up to ₦150,000</option>
              <option value="200000">Up to ₦200,000</option>
              <option value="300000">Up to ₦300,000</option>
            </select>
          </div>

          <div>
            <label htmlFor="discover-sort" className="field-label">Order by</label>
            <select
              id="discover-sort"
              className="field-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="rating">Highest rated</option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-3)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
            {[
              { tag: 'reliable_power', label: '24/7 power', icon: <Zap size={14} /> },
              { tag: 'parking', label: 'Parking', icon: <Car size={14} /> },
              { tag: 'pool', label: 'Pool', icon: <Waves size={14} /> },
              { tag: 'wifi', label: 'Wi-Fi', icon: <Wifi size={14} /> },
            ].map((item) => (
              <button
                key={item.tag}
                type="button"
                onClick={() => toggleAmenity(item.tag)}
                className={`chip ${amenities.includes(item.tag) ? 'chip-active' : ''}`}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-3)' }}>
            <span className="text-sm text-muted tabular-nums">
              {loading
                ? 'Loading catalogue…'
                : `${properties.length} verified residence${properties.length === 1 ? '' : 's'}`}
            </span>
            {hasActiveFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                <RotateCcw size={14} /> Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 'var(--s-6)',
            borderRadius: 'var(--r-md)',
            background: 'var(--danger-bg)',
            color: 'var(--danger)',
          }}
        >
          {error}
        </div>
      )}

      {!loading && !error && properties.length === 0 && (
        <div className="surface-muted" style={{ padding: 'var(--s-12) var(--s-6)', textAlign: 'center' }}>
          <h2 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
            No verified stays match those filters.
          </h2>
          <p className="text-muted" style={{ marginBottom: 'var(--s-6)' }}>
            Widen a filter or let Halston Match rank close alternatives for your trip.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--s-3)', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={resetFilters}>
              Clear filters
            </button>
            <button type="button" className="btn btn-primary" onClick={onSwitchToMatch}>
              Open Halston Match
            </button>
          </div>
        </div>
      )}

      {!loading && properties.length > 0 && (
        <div className="grid-3">
          {properties.map((prop) => (
            <article
              key={prop.property_id}
              className="surface surface-interactive"
              onClick={() => onSelectProperty(prop.property_id)}
              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <div style={{ position: 'relative' }}>
                <img
                  src={prop.cover_image_url}
                  alt={`${prop.title} in ${prop.district}, Abuja`}
                  width={600}
                  height={400}
                  style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover' }}
                />
                <div style={{ position: 'absolute', top: 'var(--s-3)', left: 'var(--s-3)' }}>
                  <span className="tag tag-verified" style={{ background: 'var(--bg)' }}>
                    <ShieldCheck size={14} /> Verified
                  </span>
                </div>
                <div
                  style={{
                    position: 'absolute',
                    bottom: 'var(--s-3)',
                    right: 'var(--s-3)',
                    background: 'var(--bg)',
                    padding: '6px 12px',
                    borderRadius: 'var(--r-sm)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <span className="tabular-nums" style={{ fontWeight: 600 }}>
                    {formatNaira(prop.nightly_price)}
                  </span>
                  <span className="text-sm text-muted"> / night</span>
                </div>
              </div>

              <div style={{ padding: 'var(--s-6)', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 'var(--s-2)',
                  }}
                >
                  <span
                    className="text-sm text-muted"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <MapPin size={14} /> {prop.district}
                  </span>
                  {prop.avg_rating != null ? (
                    <span
                      className="tabular-nums text-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                    >
                      <Star size={14} />
                      {prop.avg_rating.toFixed(1)}
                      <span className="text-muted" style={{ fontWeight: 400 }}>
                        ({prop.review_count})
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm text-muted">New listing</span>
                  )}
                </div>

                <h2 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>
                  {prop.title}
                </h2>

                <div
                  className="text-sm text-muted"
                  style={{ display: 'flex', gap: 'var(--s-4)', marginBottom: 'var(--s-4)' }}
                >
                  <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Bed size={14} /> {prop.bedrooms} bed
                  </span>
                  <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Users size={14} /> Up to {prop.max_guests}
                  </span>
                </div>

                <div
                  className="text-sm text-muted"
                  style={{ marginTop: 'auto', display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}
                >
                  {prop.has_247_power && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Zap size={14} className="text-verified" /> 24/7 power
                    </span>
                  )}
                  {prop.amenities.includes('parking') && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Car size={14} className="text-verified" /> Parking
                    </span>
                  )}
                  {prop.amenities.includes('pool') && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Waves size={14} className="text-verified" /> Pool
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default Discover;
