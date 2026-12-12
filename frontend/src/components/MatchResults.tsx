import React from 'react';
import {
  MapPin,
  Bed,
  Users,
  Check,
  Star,
  ChevronRight,
  ShieldCheck,
  Minus,
  MessageCircle,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatAmenity,
  formatNaira,
  formatShortDate,
} from '../api/client';
import type {
  ConciergePrefill,
  MatchResponse,
  ParsedIntentData,
  PropertyMatch,
} from '../types/halston';

interface MatchResultsProps {
  response: MatchResponse;
  parsedCriteria: ParsedIntentData | null;
  onViewDetails: (propertyId: string) => void;
  onReserveDirect: (match: PropertyMatch) => void;
  onEditCriteria: () => void;
  onOpenConcierge: (prefill: ConciergePrefill) => void;
}

const renderCategoryTag = (category: PropertyMatch['category']) => {
  switch (category) {
    case 'best_match':
      return <span className="tag tag-accent">Best match</span>;
    case 'strong_match':
      return <span className="tag tag-neutral">Strong match</span>;
    case 'budget_match':
      return <span className="tag tag-verified">Under budget</span>;
    case 'alternative':
    default:
      return <span className="tag tag-caution">Close alternative</span>;
  }
};

const MatchCard: React.FC<{
  match: PropertyMatch;
  onViewDetails: (id: string) => void;
  onReserveDirect: (match: PropertyMatch) => void;
}> = ({ match, onViewDetails, onReserveDirect }) => {
  // Per API contract Section 2, internal numeric `match.score` is never shown to guests.
  return (
    <article className="surface" style={{ overflow: 'hidden', marginBottom: 'var(--s-6)' }}>
      <div style={{ position: 'relative' }}>
        <img
          src={match.cover_image_url}
          alt={`${match.title} in ${match.district}, Abuja`}
          width={860}
          height={484}
          onClick={() => onViewDetails(match.property_id)}
          style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', cursor: 'pointer' }}
        />
        <div style={{ position: 'absolute', top: 'var(--s-4)', left: 'var(--s-4)' }}>
          {renderCategoryTag(match.category)}
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 'var(--s-4)',
            right: 'var(--s-4)',
            background: 'var(--bg)',
            padding: 'var(--s-2) var(--s-4)',
            borderRadius: 'var(--r-sm)',
            border: '1px solid var(--line)',
          }}
        >
          <span className="heading-md tabular-nums">{formatNaira(match.nightly_price)}</span>
          <span className="text-sm text-muted"> / night</span>
          {match.total_price != null && match.total_nights != null && match.total_nights > 1 && (
            <div className="tabular-nums text-muted" style={{ fontSize: '0.75rem', textAlign: 'right' }}>
              {formatNaira(match.total_price)} for {match.total_nights} nights
            </div>
          )}
        </div>
      </div>

      <div style={{ padding: 'var(--s-6)' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 'var(--s-3)',
            marginBottom: 'var(--s-2)',
          }}
        >
          <span className="tag tag-verified">
            <ShieldCheck size={14} /> Verified
          </span>
          {match.avg_rating != null ? (
            <span
              className="tabular-nums text-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
            >
              <Star size={14} />
              {match.avg_rating.toFixed(1)}
              <span className="text-muted" style={{ fontWeight: 400 }}>
                ({match.review_count})
              </span>
            </span>
          ) : (
            <span className="text-sm text-muted">New listing</span>
          )}
        </div>

        <h2
          className="heading-lg"
          onClick={() => onViewDetails(match.property_id)}
          style={{ marginBottom: 'var(--s-2)', cursor: 'pointer' }}
        >
          {match.title}
        </h2>

        <div
          className="text-sm text-muted"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 'var(--s-4)',
            marginBottom: 'var(--s-6)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={15} /> {match.district}, Abuja
          </span>
          <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Bed size={15} /> {match.bedrooms} bedroom{match.bedrooms === 1 ? '' : 's'}
          </span>
          <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Users size={15} /> Up to {match.max_guests} guests
          </span>
        </div>

        {/* Why Halston Recommended This */}
        {(match.match_reasons.length > 0 || match.tradeoffs.length > 0) && (
          <div className="surface-muted" style={{ padding: 'var(--s-4)', marginBottom: 'var(--s-6)' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 'var(--s-2)' }}>
              Why Halston recommended this
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2) var(--s-4)' }}>
              {match.match_reasons.map((reason) => (
                <span
                  key={reason}
                  className="text-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Check size={15} className="text-verified" style={{ flexShrink: 0 }} />
                  {reason}
                </span>
              ))}
            </div>
            {match.tradeoffs.length > 0 && (
              <div style={{ marginTop: 'var(--s-3)', display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2) var(--s-4)' }}>
                {match.tradeoffs.map((t) => (
                  <span
                    key={t}
                    className="text-sm text-caution"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}
                  >
                    <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                    Tradeoff: {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Matched / Missing Amenities */}
        {((match.amenities_matched ?? []).length > 0 ||
          (match.amenities_missing ?? []).length > 0) && (
          <div
            style={{
              marginBottom: 'var(--s-6)',
              display: 'flex',
              gap: 'var(--s-3) var(--s-6)',
              flexWrap: 'wrap',
            }}
          >
            {(match.amenities_matched ?? []).map((am) => (
              <span
                key={am}
                className="text-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Check size={15} className="text-verified" />
                {formatAmenity(am)}
              </span>
            ))}
            {(match.amenities_missing ?? []).map((am) => (
              <span
                key={am}
                className="text-sm text-muted"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Minus size={15} />
                <span style={{ textDecoration: 'line-through' }}>{formatAmenity(am)}</span>
              </span>
            ))}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-3)',
          }}
        >
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onViewDetails(match.property_id)}
          >
            View details
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onReserveDirect(match)}
          >
            Reserve stay <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </article>
  );
};

const buildSummarySentence = (criteria: ParsedIntentData | null): string => {
  if (!criteria) return 'Verified Abuja stays matched to your request.';
  const clauses: string[] = [];
  if (criteria.bedrooms != null) {
    clauses.push(
      `${criteria.bedrooms} bedroom${criteria.bedrooms === 1 ? '' : 's'}${
        criteria.bedroom_constraint === 'minimum' ? ' or more' : ''
      }`
    );
  }
  const locs = [...criteria.location.required, ...criteria.location.preferred];
  if (locs.length > 0) {
    clauses.push(
      criteria.location.alternatives.length > 0
        ? `in ${locs[0]} or ${criteria.location.alternatives.join(', ')}`
        : criteria.location.flexibility === 'nearby_ok'
        ? `around ${locs[0]}`
        : `in ${locs[0]}`
    );
  } else if (criteria.location.flexibility === 'anywhere') {
    clauses.push('anywhere in Abuja');
  }
  if (criteria.guests != null) {
    clauses.push(`for ${criteria.guests} guest${criteria.guests === 1 ? '' : 's'}`);
  }
  if (criteria.check_in && criteria.check_out) {
    clauses.push(`from ${formatShortDate(criteria.check_in)} to ${formatShortDate(criteria.check_out)}`);
  } else if (criteria.dates_flexible) {
    clauses.push('with flexible dates');
  }
  if (criteria.budget_max != null) {
    clauses.push(`up to ${formatNaira(criteria.budget_max)} per night`);
  }
  return clauses.length > 0
    ? `Based on your request: ${clauses.join(', ')}.`
    : 'Verified Abuja stays matched to your request.';
};

const getZeroMatchHeadline = (code?: string | null): string => {
  switch (code) {
    case 'no_properties_in_district':
      return 'We do not have verified stays in that exact neighbourhood yet.';
    case 'no_availability_for_dates':
      return 'Every matching residence in that area is booked for those dates.';
    case 'budget_too_low':
      return 'No verified stays fit within that exact nightly budget right now.';
    case 'capacity_too_high':
      return 'No single residence holds that entire group. Our concierge can arrange neighbouring apartments together.';
    default:
      return 'No residence matched every criterion exactly.';
  }
};

const MatchResults: React.FC<MatchResultsProps> = ({
  response,
  parsedCriteria,
  onViewDetails,
  onReserveDirect,
  onEditCriteria,
  onOpenConcierge,
}) => {
  const summarySentence = buildSummarySentence(parsedCriteria);

  const buildPrefill = (): ConciergePrefill => ({
    desired_district:
      parsedCriteria?.location.preferred[0] || parsedCriteria?.location.required[0] || undefined,
    check_in: parsedCriteria?.check_in || undefined,
    check_out: parsedCriteria?.check_out || undefined,
    guest_count: parsedCriteria?.guests || undefined,
    bedrooms: parsedCriteria?.bedrooms || undefined,
    max_budget: parsedCriteria?.budget_max || undefined,
    originating_request_id: response.request_id || undefined,
    message: `${summarySentence}${
      parsedCriteria?.special_requests ? ` Note: ${parsedCriteria.special_requests}` : ''
    }`,
  });

  const waLink =
    response.whatsapp_url || buildWhatsAppUrl(`Hi Halston, I need help finding a stay. ${summarySentence}`);

  const isZeroMatches = response.status === 'no_matches' || response.matches.length === 0;

  return (
    <section className="container-narrow panel-enter" style={{ paddingTop: 'var(--s-12)', paddingBottom: 'var(--s-16)' }}>
      {isZeroMatches ? (
        <div>
          <div style={{ marginBottom: 'var(--s-8)' }}>
            <h1 className="heading-xl" style={{ marginBottom: 'var(--s-3)' }}>
              No exact match found.
            </h1>
            <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-4)' }}>
              {getZeroMatchHeadline(response.suggestion_code)}
            </p>
            <button type="button" className="btn btn-outline btn-sm" onClick={onEditCriteria}>
              <SlidersHorizontal size={15} /> Adjust requirements
            </button>
          </div>

          {response.relaxed_alternatives && response.relaxed_alternatives.length > 0 && (
            <div style={{ marginBottom: 'var(--s-12)' }}>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-4)' }}>
                {response.relaxed_alternatives.length} close alternative
                {response.relaxed_alternatives.length === 1 ? '' : 's'} with noted tradeoffs
              </h2>
              {response.relaxed_alternatives.map((alt) => (
                <MatchCard
                  key={alt.property_id}
                  match={alt}
                  onViewDetails={onViewDetails}
                  onReserveDirect={onReserveDirect}
                />
              ))}
            </div>
          )}

          <div className="surface-muted" style={{ padding: 'var(--s-8)' }}>
            <h3 className="heading-lg" style={{ marginBottom: 'var(--s-3)' }}>
              Talk to a Halston agent
            </h3>
            <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-6)' }}>
              Our stay specialists check off-market partner availability across Abuja and can pair
              neighbouring apartments for larger groups. Your criteria carry over automatically.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => onOpenConcierge(buildPrefill())}
              >
                <MessageCircle size={17} /> Talk to a Halston agent
              </button>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-lg"
              >
                <MessageCircle size={17} /> Continue on WhatsApp
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div>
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
                {response.matches.length} verified stay{response.matches.length === 1 ? '' : 's'}{' '}
                matched your request
              </h1>
              <p className="body-measure text-muted">{summarySentence}</p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={onEditCriteria}>
              <SlidersHorizontal size={15} /> Edit request
            </button>
          </div>

          <div>
            {response.matches.map((m) => (
              <MatchCard
                key={m.property_id}
                match={m}
                onViewDetails={onViewDetails}
                onReserveDirect={onReserveDirect}
              />
            ))}
          </div>

          <div className="surface-muted" style={{ padding: 'var(--s-8)', marginTop: 'var(--s-8)' }}>
            <h3 className="heading-lg" style={{ marginBottom: 'var(--s-2)' }}>
              Need something slightly different?
            </h3>
            <p className="body-measure text-muted" style={{ marginBottom: 'var(--s-6)' }}>
              A Halston specialist can search unlisted partner inventory for group bookings,
              accessibility needs, or specific dates without making you start over.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-3)' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onOpenConcierge(buildPrefill())}
              >
                Talk to a Halston agent
              </button>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
              >
                <MessageCircle size={16} /> Message on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default MatchResults;
