import React, { useState } from 'react';
import { Menu, X, CalendarCheck, User } from 'lucide-react';
import HalstonLogo from './HalstonLogo';
import type { AppView, GuestProfile } from '../types/halston';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenManageBooking: () => void;
  onOpenAuth: () => void;
  guestProfile: GuestProfile | null;
}

const NAV_ITEMS: { label: string; view: AppView }[] = [
  { label: 'Home', view: 'home' },
  { label: 'Discover', view: 'discover' },
  { label: 'Match', view: 'match_wizard' },
  { label: 'Concierge', view: 'concierge' },
  { label: 'For partners', view: 'partners' },
];

const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  onOpenManageBooking,
  onOpenAuth,
  guestProfile,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="navbar-wrap">
      <div className="container">
        <div className="navbar-inner">
          <HalstonLogo variant="dark" height={42} onClick={() => go('home')} />

          <nav className="nav-links" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentView === item.view ||
                (item.view === 'match_wizard' &&
                  (currentView === 'parsed' || currentView === 'matches'));
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => go(item.view)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button type="button" onClick={onOpenManageBooking} className="btn btn-ghost btn-sm">
              <CalendarCheck size={16} />
              Manage booking
            </button>
            <button type="button" onClick={onOpenAuth} className="btn btn-outline btn-sm">
              <User size={16} />
              {guestProfile?.name ? guestProfile.name.split(' ')[0] : 'Log in'}
            </button>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? 'mobile-drawer-open' : ''}`}>
        {NAV_ITEMS.map((item) => {
          const isActive = currentView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => go(item.view)}
              aria-current={isActive ? 'page' : undefined}
              className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
              style={{ textAlign: 'left', width: '100%' }}
            >
              {item.label}
            </button>
          );
        })}
        <div
          style={{
            display: 'flex',
            gap: 'var(--s-3)',
            marginTop: 'var(--s-3)',
            paddingTop: 'var(--s-4)',
          }}
        >
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ flex: 1 }}
            onClick={() => {
              setMobileOpen(false);
              onOpenManageBooking();
            }}
          >
            Manage booking
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
            onClick={() => {
              setMobileOpen(false);
              onOpenAuth();
            }}
          >
            {guestProfile?.name ? guestProfile.name.split(' ')[0] : 'Log in'}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
