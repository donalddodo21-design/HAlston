import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  Inbox,
  Building2,
  CalendarOff,
  Users,
  RefreshCw,
  LogOut,
  ArrowLeft,
  Check,
  XCircle,
  MessageCircle,
  ShieldCheck,
  Plus,
  Trash2,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  Bed,
  Calendar,
  Wallet,
} from 'lucide-react';
import HalstonLogo from '../HalstonLogo';
import VerificationAuditModal from './VerificationAuditModal';
import {
  adminLogin,
  createAdminAgent,
  createAdminProperty,
  createPropertyBlock,
  deletePropertyBlock,
  fetchAdminAgents,
  fetchAdminOverview,
  fetchAdminProperties,
  fetchAdminRequests,
  fetchAdminReservations,
  fetchPropertyBlocks,
  updateAdminListingStatus,
  updateAdminRequest,
  updateAdminReservationStatus,
} from '../../api/adminClient';
import type {
  AdminAgentItem,
  AdminAvailabilityBlock,
  AdminOverviewKPIs,
  AdminPropertyItem,
  AdminRequestItem,
  AdminReservation,
} from '../../api/adminClient';
import { ABUJA_DISTRICTS, formatNaira, formatShortDate } from '../../api/client';

interface AdminDashboardProps {
  onExitAdmin: () => void;
}

type AdminTab =
  | 'overview'
  | 'reservations'
  | 'requests'
  | 'properties'
  | 'availability'
  | 'agents';

const PIN_STORAGE_KEY = 'halston_admin_pin_v1';

const statusTagClass = (status: string): string => {
  const s = status.toLowerCase();
  if (['confirmed', 'paid', 'approved', 'published', 'completed'].includes(s)) {
    return 'tag tag-verified';
  }
  if (
    ['pending', 'new', 'assigned', 'under_review', 'action_required', 'waiting_for_customer'].includes(
      s
    )
  ) {
    return 'tag tag-caution';
  }
  if (['cancelled', 'rejected', 'suspended', 'delisted', 'failed'].includes(s)) {
    return 'tag tag-danger';
  }
  return 'tag tag-neutral';
};

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onExitAdmin }) => {
  const [pin, setPin] = useState<string>(() => sessionStorage.getItem(PIN_STORAGE_KEY) || '');
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [kpis, setKpis] = useState<AdminOverviewKPIs | null>(null);
  const [reservations, setReservations] = useState<AdminReservation[]>([]);
  const [resFilter, setResFilter] = useState<string>('all');
  const [requests, setRequests] = useState<AdminRequestItem[]>([]);
  const [reqTypeFilter, setReqTypeFilter] = useState<string>('all');
  const [properties, setProperties] = useState<AdminPropertyItem[]>([]);
  const [propFilter, setPropFilter] = useState<string>('all');
  const [agents, setAgents] = useState<AdminAgentItem[]>([]);

  const [availPropId, setAvailPropId] = useState<string>('');
  const [blocks, setBlocks] = useState<AdminAvailabilityBlock[]>([]);
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');
  const [blockReason, setBlockReason] = useState('owner_blocked');

  const [auditTarget, setAuditTarget] = useState<AdminPropertyItem | null>(null);
  const [showAddProp, setShowAddProp] = useState(false);
  const [newProp, setNewProp] = useState({
    title: '',
    district: 'Jahi',
    address: '',
    property_type: 'apartment',
    bedrooms: 2,
    bathrooms: 2,
    max_guests: 4,
    base_price_per_night: 140000,
    has_247_power: true,
    has_wifi: true,
    has_parking: true,
    has_pool: false,
    has_water: true,
    power_setup_details: '',
    description: '',
    cover_image_url: '',
  });
  const [newAgent, setNewAgent] = useState({
    first_name: '',
    last_name: '',
    email: '',
    role: 'match_specialist',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadAll = useCallback(async () => {
    if (!pin) return;
    setLoading(true);
    try {
      const [ov, resList, reqList, propList, agentList] = await Promise.all([
        fetchAdminOverview(pin),
        fetchAdminReservations(pin, resFilter),
        fetchAdminRequests(pin, reqTypeFilter, 'all'),
        fetchAdminProperties(pin, propFilter),
        fetchAdminAgents(pin),
      ]);
      setKpis(ov);
      setReservations(resList);
      setRequests(reqList);
      setProperties(propList);
      setAgents(agentList);
      if (!availPropId && propList.length > 0) {
        setAvailPropId(propList[0].id);
      }
    } catch {
      sessionStorage.removeItem(PIN_STORAGE_KEY);
      setPin('');
      setLoginError('Session expired or backend unreachable.');
    } finally {
      setLoading(false);
    }
  }, [pin, resFilter, reqTypeFilter, propFilter, availPropId]);

  useEffect(() => {
    if (pin) loadAll();
  }, [pin, loadAll]);

  useEffect(() => {
    if (pin && availPropId) {
      fetchPropertyBlocks(pin, availPropId)
        .then(setBlocks)
        .catch(() => setBlocks([]));
    }
  }, [pin, availPropId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const ok = await adminLogin(pinInput.trim());
      if (ok) {
        sessionStorage.setItem(PIN_STORAGE_KEY, pinInput.trim());
        setPin(pinInput.trim());
        setPinInput('');
      } else {
        setLoginError('Incorrect access PIN. Local development PIN is HALSTON-ADMIN.');
      }
    } catch {
      setLoginError('Could not reach Halston backend on port 8000.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(PIN_STORAGE_KEY);
    setPin('');
  };

  const handleResStatus = async (resId: string, status: string, payment?: string) => {
    try {
      await updateAdminReservationStatus(pin, resId, status, payment);
      showToast(
        status === 'cancelled'
          ? 'Reservation cancelled and blocked dates released.'
          : `Reservation marked ${status}.`
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleReqUpdate = async (
    reqId: string,
    payload: { status?: string; assigned_agent_id?: string }
  ) => {
    try {
      await updateAdminRequest(pin, reqId, payload);
      showToast('Customer request updated.');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleTogglePublish = async (prop: AdminPropertyItem) => {
    const nextStatus = prop.listing_status === 'published' ? 'delisted' : 'published';
    try {
      await updateAdminListingStatus(pin, prop.id, nextStatus);
      showToast(
        nextStatus === 'published'
          ? `${prop.title} is now live in Discover and Match.`
          : `${prop.title} removed from public inventory.`
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not change publish status.');
    }
  };

  const handleAddProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAdminProperty(pin, newProp);
      setShowAddProp(false);
      setNewProp({
        title: '',
        district: 'Jahi',
        address: '',
        property_type: 'apartment',
        bedrooms: 2,
        bathrooms: 2,
        max_guests: 4,
        base_price_per_night: 140000,
        has_247_power: true,
        has_wifi: true,
        has_parking: true,
        has_pool: false,
        has_water: true,
        power_setup_details: '',
        description: '',
        cover_image_url: '',
      });
      showToast('Residence added as pending draft for site inspection.');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create residence.');
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!availPropId || !blockStart || !blockEnd) return;
    try {
      await createPropertyBlock(pin, availPropId, {
        start_date: blockStart,
        end_date: blockEnd,
        reason: blockReason,
      });
      setBlockStart('');
      setBlockEnd('');
      showToast('Dates blocked on residence calendar.');
      const updated = await fetchPropertyBlocks(pin, availPropId);
      setBlocks(updated);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to block dates.');
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    try {
      await deletePropertyBlock(pin, blockId);
      showToast('Manual date block released.');
      const updated = await fetchPropertyBlocks(pin, availPropId);
      setBlocks(updated);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove block.');
    }
  };

  const handleAddAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAdminAgent(pin, newAgent);
      setNewAgent({ first_name: '', last_name: '', email: '', role: 'match_specialist' });
      showToast('Specialist added to Halston roster.');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add agent.');
    }
  };

  // Staff Login Gate
  if (!pin) {
    return (
      <main
        style={{
          minHeight: '100vh',
          background: 'var(--surface)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--s-6)',
        }}
      >
        <div className="surface" style={{ width: '100%', maxWidth: '420px', padding: 'var(--s-8)' }}>
          <div style={{ marginBottom: 'var(--s-6)' }}>
            <HalstonLogo variant="dark" height={46} />
            <h1 className="heading-lg" style={{ marginTop: 'var(--s-4)', marginBottom: 'var(--s-2)' }}>
              Halston operations sign-in
            </h1>
            <p className="text-sm text-muted">
              Enter your staff access PIN to manage bookings, requests, and inspections.
            </p>
          </div>

          {loginError && (
            <div
              role="alert"
              style={{
                padding: 'var(--s-3)',
                borderRadius: 'var(--r-sm)',
                background: 'var(--danger-bg)',
                color: 'var(--danger)',
                fontSize: '0.875rem',
                marginBottom: 'var(--s-4)',
              }}
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 'var(--s-4)' }}>
            <div>
              <label htmlFor="admin-pin" className="field-label">
                <Lock size={14} style={{ verticalAlign: 'text-bottom', marginRight: '5px' }} />
                Staff access PIN
              </label>
              <input
                id="admin-pin"
                required
                type="password"
                className="field-input"
                placeholder="HALSTON-ADMIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
              />
              <p className="text-muted text-sm" style={{ marginTop: 'var(--s-2)' }}>
                Local development PIN: <code className="tabular-nums">HALSTON-ADMIN</code>
              </p>
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={loggingIn}
            >
              {loggingIn ? 'Verifying…' : 'Open control room'}
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="btn btn-ghost btn-sm"
              style={{ width: '100%' }}
            >
              <ArrowLeft size={15} /> Return to public website
            </button>
          </form>
        </div>
      </main>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} /> },
    {
      id: 'reservations',
      label: 'Reservations',
      icon: <CalendarCheck size={16} />,
      badge: kpis?.pending_reservations || 0,
    },
    {
      id: 'requests',
      label: 'Requests',
      icon: <Inbox size={16} />,
      badge: kpis?.open_requests || 0,
    },
    {
      id: 'properties',
      label: 'Properties & verification',
      icon: <Building2 size={16} />,
      badge: (kpis?.pending_verification || 0) + (kpis?.approved_unpublished || 0),
    },
    { id: 'availability', label: 'Availability', icon: <CalendarOff size={16} /> },
    { id: 'agents', label: 'Agents', icon: <Users size={16} /> },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--surface)', paddingBottom: 'var(--s-16)' }}>
      {/* Top Staff Header */}
      <header
        style={{
          background: 'var(--accent)',
          color: 'var(--accent-text)',
          position: 'sticky',
          top: 0,
          zIndex: 90,
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-4)',
            minHeight: '72px',
            paddingTop: 'var(--s-2)',
            paddingBottom: 'var(--s-2)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-4)' }}>
            <HalstonLogo variant="light" height={38} onClick={() => setTab('overview')} />
            <span className="text-sm" style={{ color: 'var(--accent-muted)', fontWeight: 600 }}>
              Operations control room
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadAll} disabled={loading} style={adminHeaderBtnStyle}>
              <RefreshCw size={15} /> {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button type="button" onClick={onExitAdmin} style={adminHeaderBtnStyle}>
              <ArrowLeft size={15} /> Public site
            </button>
            <button type="button" onClick={handleLogout} style={adminHeaderBtnStyle}>
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 'var(--s-6)',
            right: 'var(--s-6)',
            zIndex: 1200,
            background: 'var(--text)',
            color: 'var(--accent-text)',
            padding: 'var(--s-3) var(--s-6)',
            borderRadius: 'var(--r-sm)',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <nav
        aria-label="Operations sections"
        style={{ background: 'var(--bg)', borderBottom: '1px solid var(--line)', marginBottom: 'var(--s-8)' }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            gap: 'var(--s-2)',
            overflowX: 'auto',
            paddingTop: 'var(--s-3)',
            paddingBottom: 'var(--s-3)',
          }}
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`chip ${active ? 'chip-active' : ''}`}
                style={{ flexShrink: 0 }}
              >
                {t.icon}
                {t.label}
                {t.badge != null && t.badge > 0 && (
                  <span
                    className="tabular-nums"
                    style={{
                      background: active ? 'var(--bg)' : 'var(--accent)',
                      color: active ? 'var(--text)' : 'var(--accent-text)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '1px 7px',
                      borderRadius: 'var(--r-pill)',
                    }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="container panel-enter">
        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && kpis && (
          <div>
            <h1 className="heading-xl" style={{ marginBottom: 'var(--s-6)' }}>
              Daily operations overview
            </h1>

            <div className="grid-3" style={{ marginBottom: 'var(--s-8)' }}>
              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Pending bookings</div>
                <div className="heading-xl tabular-nums">{kpis.pending_reservations}</div>
                <div className="text-muted text-sm tabular-nums" style={{ marginTop: 'var(--s-2)' }}>
                  {formatNaira(kpis.pending_revenue)} awaiting payment confirmation
                </div>
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Confirmed revenue</div>
                <div className="heading-xl text-verified tabular-nums">{formatNaira(kpis.confirmed_revenue)}</div>
                <div className="text-muted text-sm tabular-nums" style={{ marginTop: 'var(--s-2)' }}>
                  {kpis.confirmed_reservations} confirmed out of {kpis.total_reservations} bookings
                </div>
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Active verified stays</div>
                <div className="heading-xl tabular-nums">
                  {kpis.active_properties}{' '}
                  <span className="text-muted" style={{ fontSize: '1.125rem' }}>
                    / {kpis.total_properties}
                  </span>
                </div>
                <div className="text-muted text-sm tabular-nums" style={{ marginTop: 'var(--s-2)' }}>
                  {kpis.pending_verification} pending inspection, {kpis.approved_unpublished} unpublished
                </div>
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Open customer requests</div>
                <div className="heading-xl tabular-nums">{kpis.open_requests}</div>
                <div className="text-muted text-sm tabular-nums" style={{ marginTop: 'var(--s-2)' }}>
                  {kpis.unassigned_concierge} unassigned concierge lead
                  {kpis.unassigned_concierge === 1 ? '' : 's'}
                </div>
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Today’s turnovers</div>
                <div className="heading-xl tabular-nums">
                  {kpis.todays_checkins} in, {kpis.todays_checkouts} out
                </div>
                <div className="text-muted text-sm" style={{ marginTop: 'var(--s-2)' }}>
                  Scheduled arrivals and departures today
                </div>
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div className="text-sm text-muted" style={{ marginBottom: 'var(--s-2)' }}>Active specialists</div>
                <div className="heading-xl tabular-nums">{kpis.active_agents}</div>
                <div className="text-muted text-sm" style={{ marginTop: 'var(--s-2)' }}>
                  Abuja stay-matching and concierge team
                </div>
              </div>
            </div>

            <div className="surface" style={{ padding: 'var(--s-6)' }}>
              <h2 className="heading-lg" style={{ marginBottom: 'var(--s-4)' }}>
                Items needing attention
              </h2>
              <div className="grid-3" style={{ gap: 'var(--s-4)' }}>
                <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
                  <h3 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>Payment verification</h3>
                  <p className="text-sm text-muted tabular-nums" style={{ marginBottom: 'var(--s-4)' }}>
                    {kpis.pending_reservations} booking(s) waiting for payment confirmation and
                    check-in instructions.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setResFilter('pending');
                      setTab('reservations');
                    }}
                  >
                    Review pending bookings
                  </button>
                </div>

                <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
                  <h3 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>Concierge and match leads</h3>
                  <p className="text-sm text-muted tabular-nums" style={{ marginBottom: 'var(--s-4)' }}>
                    {kpis.open_requests} active customer request(s) ready for specialist assignment.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setTab('requests')}
                  >
                    Open requests inbox
                  </button>
                </div>

                <div className="surface-muted" style={{ padding: 'var(--s-6)' }}>
                  <h3 className="heading-md" style={{ marginBottom: 'var(--s-2)' }}>Verification queue</h3>
                  <p className="text-sm text-muted tabular-nums" style={{ marginBottom: 'var(--s-4)' }}>
                    {kpis.pending_verification} residence(s) awaiting physical site inspection.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setPropFilter('pending');
                      setTab('properties');
                    }}
                  >
                    Open verification queue
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: RESERVATIONS */}
        {tab === 'reservations' && (
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--s-4)',
                marginBottom: 'var(--s-6)',
              }}
            >
              <h1 className="heading-xl tabular-nums">Reservations ({reservations.length})</h1>

              <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`chip ${resFilter === st ? 'chip-active' : ''}`}
                    onClick={() => setResFilter(st)}
                  >
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {reservations.length === 0 ? (
              <div className="surface" style={{ padding: 'var(--s-12) var(--s-6)', textAlign: 'center' }}>
                <p className="text-muted">No reservations match this status filter.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
                {reservations.map((r) => (
                  <div key={r.id} className="surface" style={{ padding: 'var(--s-6)' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 'var(--s-4)',
                        marginBottom: 'var(--s-4)',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', flexWrap: 'wrap', marginBottom: 'var(--s-2)' }}>
                          <span className="tabular-nums" style={{ fontWeight: 600, letterSpacing: '0.06em' }}>
                            {r.reference_code}
                          </span>
                          <span className={statusTagClass(r.status)}>{r.status}</span>
                          <span className={statusTagClass(r.payment_status)}>
                            Payment: {r.payment_status}
                          </span>
                        </div>
                        <h2 className="heading-md">{r.property_title}</h2>
                        <p className="text-muted text-sm tabular-nums">
                          {r.district}, {formatShortDate(r.check_in)} to {formatShortDate(r.check_out)} (
                          {r.total_nights} night{r.total_nights === 1 ? '' : 's'}), {r.guest_count} guests
                        </p>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div className="heading-lg tabular-nums">{formatNaira(r.total_amount)}</div>
                        <div className="text-muted text-sm tabular-nums">
                          <strong>{r.guest_name}</strong> ({r.guest_phone})
                        </div>
                        {r.guest_email && <div className="text-muted text-sm">{r.guest_email}</div>}
                      </div>
                    </div>

                    {r.special_requests && (
                      <div className="surface-muted text-sm" style={{ padding: 'var(--s-3) var(--s-4)', marginBottom: 'var(--s-4)' }}>
                        <strong>Guest note:</strong> {r.special_requests}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleResStatus(r.id, 'confirmed', 'paid')}
                        >
                          <Check size={15} /> Confirm and mark paid
                        </button>
                      )}
                      {r.status === 'confirmed' && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleResStatus(r.id, 'completed', 'paid')}
                        >
                          <Check size={15} /> Mark stay completed
                        </button>
                      )}
                      {r.status !== 'cancelled' && r.status !== 'completed' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-danger"
                          onClick={() => handleResStatus(r.id, 'cancelled')}
                        >
                          <XCircle size={15} /> Cancel and release dates
                        </button>
                      )}
                      <a
                        href={r.guest_whatsapp_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-whatsapp btn-sm"
                        style={{ marginLeft: 'auto' }}
                      >
                        <MessageCircle size={15} /> WhatsApp guest
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CUSTOMER REQUESTS */}
        {tab === 'requests' && (
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--s-4)',
                marginBottom: 'var(--s-6)',
              }}
            >
              <h1 className="heading-xl tabular-nums">Customer requests ({requests.length})</h1>
              <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
                {['all', 'concierge', 'match'].map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    className={`chip ${reqTypeFilter === tp ? 'chip-active' : ''}`}
                    onClick={() => setReqTypeFilter(tp)}
                  >
                    {tp === 'all' ? 'All types' : tp.charAt(0).toUpperCase() + tp.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {requests.length === 0 ? (
              <div className="surface" style={{ padding: 'var(--s-12) var(--s-6)', textAlign: 'center' }}>
                <p className="text-muted">
                  No customer requests recorded yet. New Match and Concierge requests from the
                  website appear here automatically.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
                {requests.map((req) => (
                  <div key={req.id} className="surface" style={{ padding: 'var(--s-6)' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 'var(--s-6)',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '260px' }}>
                        <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', alignItems: 'center', marginBottom: 'var(--s-2)' }}>
                          <span className="tabular-nums" style={{ fontWeight: 600 }}>
                            {req.reference_code}
                          </span>
                          <span className="tag tag-neutral">{req.type}</span>
                          <span className="tag tag-neutral">{req.channel}</span>
                          <span className={statusTagClass(req.status)}>
                            {req.status.replace(/_/g, ' ')}
                          </span>
                        </div>

                        {req.guest_name && (
                          <div className="text-sm tabular-nums" style={{ fontWeight: 600, marginBottom: 'var(--s-1)' }}>
                            {req.guest_name} ({req.guest_phone || 'No phone provided'})
                          </div>
                        )}

                        {req.raw_prompt && (
                          <p className="body-measure text-muted text-sm" style={{ fontStyle: 'italic', marginBottom: 'var(--s-3)' }}>
                            “{req.raw_prompt}”
                          </p>
                        )}

                        <div className="text-sm text-muted tabular-nums" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-4)' }}>
                          {req.desired_district && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <MapPin size={14} /> {req.desired_district}
                            </span>
                          )}
                          {req.min_bedrooms && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Bed size={14} /> {req.min_bedrooms} bedrooms
                            </span>
                          )}
                          {req.guest_count && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Users size={14} /> {req.guest_count} guests
                            </span>
                          )}
                          {req.check_in && req.check_out && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Calendar size={14} /> {formatShortDate(req.check_in)} to{' '}
                              {formatShortDate(req.check_out)}
                            </span>
                          )}
                          {req.max_budget_per_night && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Wallet size={14} /> Up to {formatNaira(req.max_budget_per_night)}/night
                            </span>
                          )}
                          {req.type === 'match' && (
                            <span>{req.matched_count} matches returned</span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gap: 'var(--s-2)', minWidth: '220px', alignContent: 'start' }}>
                        <select
                          aria-label="Assign agent"
                          className="field-select"
                          value={req.assigned_agent_id || ''}
                          onChange={(e) =>
                            handleReqUpdate(req.id, { assigned_agent_id: e.target.value })
                          }
                        >
                          <option value="">Assign specialist</option>
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>{a.full_name}</option>
                          ))}
                        </select>

                        <select
                          aria-label="Update request status"
                          className="field-select"
                          value={req.status}
                          onChange={(e) => handleReqUpdate(req.id, { status: e.target.value })}
                        >
                          {[
                            'new',
                            'assigned',
                            'matched',
                            'waiting_for_customer',
                            'completed',
                            'closed',
                          ].map((st) => (
                            <option key={st} value={st}>
                              Status: {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>

                        {req.guest_whatsapp_url && (
                          <a
                            href={req.guest_whatsapp_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-whatsapp btn-sm"
                          >
                            <MessageCircle size={15} /> WhatsApp guest
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PROPERTIES & VERIFICATION */}
        {tab === 'properties' && (
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--s-4)',
                marginBottom: 'var(--s-6)',
              }}
            >
              <div>
                <h1 className="heading-xl tabular-nums">Properties and verification ({properties.length})</h1>
                <p className="text-sm text-muted">
                  Residences must pass physical inspection before publishing to Discover and Match.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAddProp(true)}
              >
                <Plus size={16} /> Add residence
              </button>
            </div>

            <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', marginBottom: 'var(--s-6)' }}>
              {[
                { key: 'all', label: 'All inventory' },
                { key: 'pending', label: 'Pending verification' },
                { key: 'approved_unpublished', label: 'Approved unpublished' },
                { key: 'published', label: 'Published live' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`chip ${propFilter === f.key ? 'chip-active' : ''}`}
                  onClick={() => setPropFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
              {properties.map((p) => {
                const isApproved = p.verification_status === 'approved';
                const isPublished = p.listing_status === 'published';
                return (
                  <div
                    key={p.id}
                    className="surface"
                    style={{
                      padding: 'var(--s-4)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 'var(--s-6)',
                      alignItems: 'center',
                    }}
                  >
                    <img
                      src={
                        p.cover_image_url ||
                        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=400&auto=format&fit=crop'
                      }
                      alt={p.title}
                      width={132}
                      height={92}
                      style={{
                        width: '132px',
                        height: '92px',
                        borderRadius: 'var(--r-sm)',
                        objectFit: 'cover',
                        flexShrink: 0,
                      }}
                    />

                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', marginBottom: 'var(--s-2)' }}>
                        <span className={statusTagClass(p.verification_status)}>
                          Verification: {p.verification_status.replace(/_/g, ' ')}
                        </span>
                        <span className={statusTagClass(p.listing_status)}>
                          Listing: {p.listing_status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <h2 className="heading-md" style={{ marginBottom: 'var(--s-1)' }}>{p.title}</h2>
                      <div className="text-muted text-sm tabular-nums">
                        {p.district}, {p.bedrooms} bedrooms, up to {p.max_guests} guests,{' '}
                        <strong>{formatNaira(p.base_price_per_night)}/night</strong>
                      </div>
                      {p.partner && (
                        <div className="text-muted text-sm tabular-nums" style={{ marginTop: 'var(--s-1)' }}>
                          Partner: {p.partner.name} ({p.partner.phone}).{' '}
                          {p.latest_verification
                            ? `Last audited ${p.latest_verification.visit_date} by ${p.latest_verification.agent_name}.`
                            : 'Awaiting first physical inspection.'}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setAuditTarget(p)}
                      >
                        <ShieldCheck size={15} /> Review audit
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={!isApproved && !isPublished}
                        title={
                          !isApproved
                            ? 'Complete verification audit before publishing'
                            : undefined
                        }
                        onClick={() => handleTogglePublish(p)}
                      >
                        {isPublished ? (
                          <>
                            <EyeOff size={15} /> Unpublish
                          </>
                        ) : (
                          <>
                            <Eye size={15} /> Publish live
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: AVAILABILITY */}
        {tab === 'availability' && (
          <div>
            <h1 className="heading-xl" style={{ marginBottom: 'var(--s-6)' }}>
              Availability and blackout dates
            </h1>

            <div className="details-layout">
              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <div style={{ marginBottom: 'var(--s-6)' }}>
                  <label htmlFor="avail-prop-select" className="field-label">Select residence</label>
                  <select
                    id="avail-prop-select"
                    className="field-select"
                    value={availPropId}
                    onChange={(e) => setAvailPropId(e.target.value)}
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.district}, {p.blocked_count} block{p.blocked_count === 1 ? '' : 's'})
                      </option>
                    ))}
                  </select>
                </div>

                <h2 className="heading-md tabular-nums" style={{ marginBottom: 'var(--s-4)' }}>
                  Blocked date ranges ({blocks.length})
                </h2>

                {blocks.length === 0 ? (
                  <p className="text-muted text-sm">
                    No blocked dates on this residence. All upcoming dates are open.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
                    {blocks.map((b) => (
                      <div
                        key={b.id}
                        className="surface-muted"
                        style={{
                          padding: 'var(--s-4)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 'var(--s-3)',
                        }}
                      >
                        <div>
                          <div className="tabular-nums" style={{ fontWeight: 600 }}>
                            {b.start_date} to {b.end_date}
                          </div>
                          <div className="text-muted text-sm">
                            Reason: {b.reason.replace(/_/g, ' ')}
                            {b.reservation_ref ? ` (Reservation ${b.reservation_ref})` : ''}
                          </div>
                        </div>

                        {b.reservation_id ? (
                          <span className="tag tag-verified">Reservation lock</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-danger"
                            onClick={() => handleDeleteBlock(b.id)}
                          >
                            <Trash2 size={15} /> Release
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <h2 className="heading-md" style={{ marginBottom: 'var(--s-4)' }}>
                  Add manual date block
                </h2>
                <form onSubmit={handleAddBlock} style={{ display: 'grid', gap: 'var(--s-4)' }}>
                  <div>
                    <label htmlFor="blk-start" className="field-label">Start date</label>
                    <input
                      id="blk-start"
                      required
                      type="date"
                      className="field-input tabular-nums"
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="blk-end" className="field-label">End date (re-open day)</label>
                    <input
                      id="blk-end"
                      required
                      type="date"
                      className="field-input tabular-nums"
                      value={blockEnd}
                      min={blockStart}
                      onChange={(e) => setBlockEnd(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="blk-reason" className="field-label">Reason</label>
                    <select
                      id="blk-reason"
                      className="field-select"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                    >
                      <option value="owner_blocked">Owner blackout</option>
                      <option value="maintenance">Maintenance or deep cleaning</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    Block dates
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: AGENTS */}
        {tab === 'agents' && (
          <div>
            <h1 className="heading-xl" style={{ marginBottom: 'var(--s-6)' }}>
              Halston stay specialists
            </h1>

            <div className="details-layout">
              <div className="grid-2" style={{ gap: 'var(--s-4)' }}>
                {agents.map((a) => (
                  <div key={a.id} className="surface" style={{ padding: 'var(--s-6)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--s-2)' }}>
                      <h2 className="heading-md">{a.full_name}</h2>
                      <span className="tag tag-verified">Active</span>
                    </div>
                    <div className="text-muted text-sm" style={{ marginBottom: 'var(--s-4)' }}>
                      {a.email} ({a.role.replace(/_/g, ' ')})
                    </div>
                    <div className="surface-muted text-sm tabular-nums" style={{ padding: 'var(--s-3)' }}>
                      <strong>{a.open_assigned_requests}</strong> open assigned request
                      {a.open_assigned_requests === 1 ? '' : 's'}
                    </div>
                  </div>
                ))}
              </div>

              <div className="surface" style={{ padding: 'var(--s-6)' }}>
                <h2 className="heading-md" style={{ marginBottom: 'var(--s-4)' }}>
                  Add specialist
                </h2>
                <form onSubmit={handleAddAgent} style={{ display: 'grid', gap: 'var(--s-4)' }}>
                  <div>
                    <label htmlFor="ag-first" className="field-label">First name</label>
                    <input
                      id="ag-first"
                      required
                      type="text"
                      className="field-input"
                      value={newAgent.first_name}
                      onChange={(e) => setNewAgent({ ...newAgent, first_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="ag-last" className="field-label">Last name</label>
                    <input
                      id="ag-last"
                      required
                      type="text"
                      className="field-input"
                      value={newAgent.last_name}
                      onChange={(e) => setNewAgent({ ...newAgent, last_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="ag-email" className="field-label">Halston email</label>
                    <input
                      id="ag-email"
                      required
                      type="email"
                      inputMode="email"
                      className="field-input"
                      placeholder="name@halston.ng"
                      value={newAgent.email}
                      onChange={(e) => setNewAgent({ ...newAgent, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="ag-role" className="field-label">Role</label>
                    <select
                      id="ag-role"
                      className="field-select"
                      value={newAgent.role}
                      onChange={(e) => setNewAgent({ ...newAgent, role: e.target.value })}
                    >
                      <option value="match_specialist">Match specialist</option>
                      <option value="concierge_lead">Concierge lead</option>
                      <option value="verification_agent">Verification inspector</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    <Plus size={15} /> Add specialist
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {auditTarget && (
        <VerificationAuditModal
          pin={pin}
          property={auditTarget}
          agents={agents}
          onClose={() => setAuditTarget(null)}
          onSuccess={() => {
            setAuditTarget(null);
            showToast('Verification audit recorded.');
            loadAll();
          }}
        />
      )}

      {showAddProp && (
        <div className="modal-backdrop" onClick={() => setShowAddProp(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-prop-heading"
            style={{ maxWidth: '640px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="add-prop-heading" className="heading-lg" style={{ marginBottom: 'var(--s-6)' }}>
              Add residence as draft
            </h2>
            <form onSubmit={handleAddProperty} style={{ display: 'grid', gap: 'var(--s-4)' }}>
              <div className="grid-2" style={{ gap: 'var(--s-3)' }}>
                <div>
                  <label htmlFor="np-title" className="field-label">Title</label>
                  <input
                    id="np-title"
                    required
                    type="text"
                    className="field-input"
                    value={newProp.title}
                    onChange={(e) => setNewProp({ ...newProp, title: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="np-dist" className="field-label">District</label>
                  <select
                    id="np-dist"
                    className="field-select"
                    value={newProp.district}
                    onChange={(e) => setNewProp({ ...newProp, district: e.target.value })}
                  >
                    {ABUJA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="np-addr" className="field-label">Street address (private)</label>
                <input
                  id="np-addr"
                  required
                  type="text"
                  className="field-input"
                  value={newProp.address}
                  onChange={(e) => setNewProp({ ...newProp, address: e.target.value })}
                />
              </div>
              <div className="grid-4" style={{ gap: 'var(--s-3)' }}>
                <div>
                  <label htmlFor="np-beds" className="field-label">Bedrooms</label>
                  <input
                    id="np-beds"
                    type="number"
                    min={1}
                    className="field-input tabular-nums"
                    value={newProp.bedrooms}
                    onChange={(e) => setNewProp({ ...newProp, bedrooms: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label htmlFor="np-baths" className="field-label">Bathrooms</label>
                  <input
                    id="np-baths"
                    type="number"
                    min={1}
                    step={0.5}
                    className="field-input tabular-nums"
                    value={newProp.bathrooms}
                    onChange={(e) => setNewProp({ ...newProp, bathrooms: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label htmlFor="np-guests" className="field-label">Max guests</label>
                  <input
                    id="np-guests"
                    type="number"
                    min={1}
                    className="field-input tabular-nums"
                    value={newProp.max_guests}
                    onChange={(e) => setNewProp({ ...newProp, max_guests: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label htmlFor="np-rate" className="field-label">Rate (₦)</label>
                  <input
                    id="np-rate"
                    required
                    type="number"
                    min={30000}
                    step={5000}
                    className="field-input tabular-nums"
                    value={newProp.base_price_per_night}
                    onChange={(e) =>
                      setNewProp({ ...newProp, base_price_per_night: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div>
                <label htmlFor="np-img" className="field-label">Cover photo URL (optional)</label>
                <input
                  id="np-img"
                  type="url"
                  className="field-input"
                  placeholder="https://images.unsplash.com/..."
                  value={newProp.cover_image_url}
                  onChange={(e) => setNewProp({ ...newProp, cover_image_url: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="np-power" className="field-label">Power hardware</label>
                <input
                  id="np-power"
                  type="text"
                  className="field-input"
                  placeholder="15KVA solar inverter and estate generator"
                  value={newProp.power_setup_details}
                  onChange={(e) => setNewProp({ ...newProp, power_setup_details: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 'var(--s-3)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddProp(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save draft residence
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const adminHeaderBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '44px',
  background: 'transparent',
  border: '1px solid var(--accent-muted)',
  color: 'var(--accent-text)',
  borderRadius: 'var(--r-sm)',
  padding: '8px 14px',
  fontSize: '0.875rem',
  fontWeight: 600,
  cursor: 'pointer',
};

export default AdminDashboard;
