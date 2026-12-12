import { useState, useEffect } from 'react';
import './index.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Hero from './components/Hero';
import ParsedIntent from './components/ParsedIntent';
import MatchWizard from './components/MatchWizard';
import MatchResults from './components/MatchResults';
import Discover from './components/Discover';
import PropertyDetails from './components/PropertyDetails';
import Concierge from './components/Concierge';
import PartnerOnboarding from './components/PartnerOnboarding';
import GuestCheckout from './components/GuestCheckout';
import ManageBookingModal from './components/ManageBookingModal';
import AuthModal from './components/AuthModal';
import AdminDashboard from './components/admin/AdminDashboard';
import NotFound from './components/NotFound';
import {
  getDefaultWeekendDates,
  parsePrompt,
  submitStructuredMatch,
} from './api/client';
import type {
  AppView,
  ConciergePrefill,
  GuestProfile,
  MatchResponse,
  ParsedIntentData,
  PropertyMatch,
} from './types/halston';

const GUEST_STORAGE_KEY = 'halston_guest_profile_v1';

const EMPTY_PARSED: ParsedIntentData = {
  location: { required: [], preferred: [], alternatives: [], flexibility: 'exact' },
  bedrooms: null,
  bedroom_constraint: 'exact',
  guests: null,
  property_type: null,
  check_in: null,
  check_out: null,
  dates_flexible: false,
  dates_raw: '',
  budget_max: null,
  budget_period: 'per_night',
  required_amenities: [],
  preferred_amenities: [],
  required_utilities: [],
  excluded_features: [],
  experience_preferences: [],
  special_requests: null,
  needs_clarification: false,
  clarification_reason: null,
};

const VIEW_TITLES: Record<AppView, string> = {
  home: 'Halston | Don’t search. Tell Halston.',
  parsed: 'Confirm your request | Halston',
  match_wizard: 'Halston Match | Find your stay in Abuja',
  matches: 'Matched residences | Halston',
  discover: 'Halston Discover | Verified Abuja stays',
  details: 'Residence dossier | Halston',
  concierge: 'Halston Concierge | Speak with a specialist',
  partners: 'For property partners | Halston',
  admin: 'Operations control room | Halston',
  not_found: 'Page not found | Halston',
};

function App() {
  const [view, setView] = useState<AppView>('home');
  const [previousView, setPreviousView] = useState<AppView>('home');
  const [missingPath, setMissingPath] = useState<string>('');

  const [rawPrompt, setRawPrompt] = useState('');
  const [parsedIntent, setParsedIntent] = useState<ParsedIntentData | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [clarificationPrompt, setClarificationPrompt] = useState<string | null>(null);
  const [matchResponse, setMatchResponse] = useState<MatchResponse | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [discoverDistrict, setDiscoverDistrict] = useState<string>('All');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [conciergePrefill, setConciergePrefill] = useState<ConciergePrefill | null>(null);
  const [directCheckoutMatch, setDirectCheckoutMatch] = useState<PropertyMatch | null>(null);

  const [showManageBooking, setShowManageBooking] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [guestProfile, setGuestProfile] = useState<GuestProfile | null>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as GuestProfile) : null;
    } catch {
      return null;
    }
  });

  // Update browser tab title on every view change (Wayfinding principle)
  useEffect(() => {
    document.title = VIEW_TITLES[view] || VIEW_TITLES.home;
  }, [view]);

  // Deep-link and 404 route detection
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const path = window.location.pathname;

    if (params.get('admin') === '1' || path === '/admin') {
      setView('admin');
      return;
    }
    const sharedPropId = params.get('property');
    if (sharedPropId) {
      setSelectedPropertyId(sharedPropId);
      setPreviousView('discover');
      setView('details');
      return;
    }
    if (path === '/discover') {
      setView('discover');
    } else if (path === '/match') {
      setView('match_wizard');
    } else if (path === '/concierge') {
      setView('concierge');
    } else if (path === '/partners') {
      setView('partners');
    } else if (path !== '/' && path !== '/index.html') {
      setMissingPath(path);
      setView('not_found');
    }
  }, []);

  const saveGuestProfile = (profile: GuestProfile) => {
    setGuestProfile(profile);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  };

  const clearGuestProfile = () => {
    setGuestProfile(null);
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const navigate = (next: AppView) => {
    setBannerError(null);
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeroPromptSubmit = async (promptText: string) => {
    setBannerError(null);
    setRawPrompt(promptText);
    setIsParsing(true);
    try {
      const res = await parsePrompt(promptText, { parseOnly: true });
      if (res.status === 'parse_error') {
        setBannerError(res.message || 'Could not parse that request. Try rephrasing with area and dates.');
        return;
      }
      const extracted = res.parsed || res.parsed_so_far || EMPTY_PARSED;
      setParsedIntent(extracted);
      setMissingFields(res.missing_fields || []);
      setClarificationPrompt(res.clarification_prompt || null);
      setView('parsed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setBannerError('Unable to reach Halston backend on port 8000.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleRunMatch = async (criteria: ParsedIntentData) => {
    setBannerError(null);
    setParsedIntent(criteria);
    setIsMatching(true);
    try {
      const res = await submitStructuredMatch(criteria);
      setMatchResponse(res);
      setView('matches');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setBannerError('Unable to fetch matches right now. Check that the backend is running.');
    } finally {
      setIsMatching(false);
    }
  };

  const handleOpenProperty = (propertyId: string, fromView: AppView) => {
    setPreviousView(fromView);
    setSelectedPropertyId(propertyId);
    setView('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenConcierge = (prefill?: ConciergePrefill) => {
    setConciergePrefill(prefill || null);
    navigate('concierge');
  };

  if (view === 'admin') {
    return (
      <AdminDashboard
        onExitAdmin={() => {
          if (window.location.search.includes('admin=1') || window.location.pathname === '/admin') {
            window.history.replaceState({}, '', '/');
          }
          navigate('home');
        }}
      />
    );
  }

  const defaultWeekend = getDefaultWeekendDates();
  const activeCheckIn = parsedIntent?.check_in || defaultWeekend.check_in;
  const activeCheckOut = parsedIntent?.check_out || defaultWeekend.check_out;
  const activeGuests = parsedIntent?.guests || 2;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        currentView={view}
        onNavigate={(v) => {
          if (v === 'concierge') setConciergePrefill(null);
          if (v === 'discover') setDiscoverDistrict('All');
          navigate(v);
        }}
        onOpenManageBooking={() => setShowManageBooking(true)}
        onOpenAuth={() => setShowAuthModal(true)}
        guestProfile={guestProfile}
      />

      {bannerError && (
        <div
          role="alert"
          style={{
            background: 'var(--danger-bg)',
            color: 'var(--danger)',
            padding: 'var(--s-3) var(--s-6)',
            textAlign: 'center',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {bannerError}
        </div>
      )}

      <main style={{ flex: 1 }}>
        {view === 'home' && (
          <Hero
            onSubmitPrompt={handleHeroPromptSubmit}
            onNavigate={navigate}
            onSelectProperty={(id) => handleOpenProperty(id, 'home')}
            isSubmitting={isParsing}
          />
        )}

        {view === 'parsed' && parsedIntent && (
          <ParsedIntent
            rawPrompt={rawPrompt}
            initialParsed={parsedIntent}
            initialMissingFields={missingFields}
            initialClarificationPrompt={clarificationPrompt}
            onBack={() => navigate('home')}
            onConfirm={handleRunMatch}
            isMatching={isMatching}
          />
        )}

        {view === 'match_wizard' && (
          <MatchWizard onSubmitMatch={handleRunMatch} isSubmitting={isMatching} />
        )}

        {view === 'matches' && matchResponse && (
          <MatchResults
            response={matchResponse}
            parsedCriteria={parsedIntent}
            onViewDetails={(id) => handleOpenProperty(id, 'matches')}
            onReserveDirect={(match) => setDirectCheckoutMatch(match)}
            onEditCriteria={() => {
              if (parsedIntent) setView('parsed');
              else setView('match_wizard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenConcierge={handleOpenConcierge}
          />
        )}

        {view === 'discover' && (
          <Discover
            initialDistrict={discoverDistrict}
            onSelectProperty={(id) => handleOpenProperty(id, 'discover')}
            onSwitchToMatch={() => navigate('match_wizard')}
          />
        )}

        {view === 'details' && selectedPropertyId && (
          <PropertyDetails
            propertyId={selectedPropertyId}
            matchRequestId={previousView === 'matches' ? matchResponse?.request_id : null}
            initialCheckIn={parsedIntent?.check_in}
            initialCheckOut={parsedIntent?.check_out}
            initialGuests={parsedIntent?.guests}
            guestProfile={guestProfile}
            onSaveGuestProfile={saveGuestProfile}
            onBack={() => navigate(previousView)}
            backLabel={
              previousView === 'matches'
                ? 'Back to matches'
                : previousView === 'discover'
                ? 'Back to discover'
                : 'Back to home'
            }
            onAskConcierge={handleOpenConcierge}
            onConflictReturnToMatch={() => {
              if (parsedIntent) handleRunMatch(parsedIntent);
              else navigate('discover');
            }}
          />
        )}

        {view === 'concierge' && (
          <Concierge prefill={conciergePrefill} guestProfile={guestProfile} />
        )}

        {view === 'partners' && <PartnerOnboarding />}

        {view === 'not_found' && (
          <NotFound missingPath={missingPath} onNavigate={navigate} />
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onSelectDistrict={(dist) => {
          setDiscoverDistrict(dist);
          navigate('discover');
        }}
      />

      {directCheckoutMatch && (
        <GuestCheckout
          propertyId={directCheckoutMatch.property_id}
          propertyTitle={directCheckoutMatch.title}
          district={directCheckoutMatch.district}
          checkIn={activeCheckIn}
          checkOut={activeCheckOut}
          guestCount={Math.min(activeGuests, directCheckoutMatch.max_guests)}
          totalAmount={
            directCheckoutMatch.total_price ??
            directCheckoutMatch.nightly_price * (directCheckoutMatch.total_nights || 2)
          }
          totalNights={directCheckoutMatch.total_nights || 2}
          requestId={matchResponse?.request_id}
          guestProfile={guestProfile}
          onSaveGuestProfile={saveGuestProfile}
          onClose={() => setDirectCheckoutMatch(null)}
          onConflictReturnToMatch={() => {
            setDirectCheckoutMatch(null);
            if (parsedIntent) handleRunMatch(parsedIntent);
          }}
        />
      )}

      {showManageBooking && <ManageBookingModal onClose={() => setShowManageBooking(false)} />}

      {showAuthModal && (
        <AuthModal
          guestProfile={guestProfile}
          onSaveProfile={saveGuestProfile}
          onClearProfile={clearGuestProfile}
          onClose={() => setShowAuthModal(false)}
        />
      )}
    </div>
  );
}

export default App;
