import React from 'react';
import { Phone, MessageCircle, MapPin } from 'lucide-react';
import HalstonLogo from './HalstonLogo';
import { HALSTON_PHONE_DISPLAY, buildWhatsAppUrl } from '../api/client';
import type { AppView } from '../types/halston';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onSelectDistrict: (district: string) => void;
}

const Footer: React.FC<FooterProps> = ({ onNavigate, onSelectDistrict }) => {
  const go = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      style={{
        backgroundColor: 'var(--accent)',
        color: 'var(--accent-text)',
        marginTop: 'var(--s-24)',
        padding: 'var(--s-16) 0 var(--s-8)',
      }}
    >
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 'var(--s-12)',
            paddingBottom: 'var(--s-12)',
          }}
        >
          {/* Brand Column with Hanging Typographic Quote */}
          <div>
            <HalstonLogo variant="light" height={46} onClick={() => go('home')} />
            <blockquote
              style={{
                margin: 'var(--s-6) 0 var(--s-4)',
                fontFamily: 'var(--font-display)',
                fontSize: '1.5rem',
                fontStyle: 'italic',
                lineHeight: 1.32,
                color: 'var(--accent-text)',
                textIndent: '-0.38em',
              }}
            >
              “I am somewhere refined. I am well taken care of here.”
            </blockquote>
            <p style={{ fontSize: '0.9375rem', color: 'var(--accent-muted)', maxWidth: '34ch' }}>
              Short-stay residences across Abuja, each inspected in person before it is listed.
            </p>
          </div>

          {/* Navigation Column */}
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--accent-text)',
                marginBottom: 'var(--s-4)',
              }}
            >
              Places
            </h2>
            <ul
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--s-2)',
              }}
            >
              {[
                { label: 'Halston Match', view: 'match_wizard' as AppView },
                { label: 'Halston Discover', view: 'discover' as AppView },
                { label: 'Halston Concierge', view: 'concierge' as AppView },
                { label: 'For property partners', view: 'partners' as AppView },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => go(link.view)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '6px 0',
                      minHeight: '44px',
                      color: 'var(--accent-muted)',
                      fontSize: '0.9375rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Abuja Neighbourhoods */}
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--accent-text)',
                marginBottom: 'var(--s-4)',
              }}
            >
              Abuja neighbourhoods
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>
              {['Jahi', 'Jabi', 'Maitama', 'Wuse 2', 'Asokoro', 'Garki'].map((dist) => (
                <button
                  key={dist}
                  type="button"
                  onClick={() => {
                    onSelectDistrict(dist);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--accent-muted)',
                    color: 'var(--accent-text)',
                    borderRadius: 'var(--r-sm)',
                    minHeight: '44px',
                    padding: '8px 14px',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                  }}
                >
                  {dist}
                </button>
              ))}
            </div>
          </div>

          {/* Concierge Desk */}
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--accent-text)',
                marginBottom: 'var(--s-4)',
              }}
            >
              Concierge desk
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)', fontSize: '0.9375rem' }}>
              <a
                href={`tel:${HALSTON_PHONE_DISPLAY.replace(/\s+/g, '')}`}
                className="tabular-nums"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 'var(--s-2)',
                  minHeight: '44px',
                  color: 'var(--accent-text)',
                }}
              >
                <Phone size={16} /> {HALSTON_PHONE_DISPLAY}
              </a>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 'var(--s-2)',
                  color: 'var(--accent-muted)',
                }}
              >
                <MapPin size={16} /> Abuja, FCT, Nigeria
              </span>
              <a
                href={buildWhatsAppUrl('Hi Halston, I need help finding a verified stay in Abuja.')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-sm"
                style={{ alignSelf: 'flex-start', marginTop: 'var(--s-2)' }}
              >
                <MessageCircle size={16} /> Message on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--s-4)',
            paddingTop: 'var(--s-6)',
            fontSize: '0.875rem',
            color: 'var(--accent-muted)',
          }}
        >
          <span>© {new Date().getFullYear()} Halston Hospitality. Abuja, Nigeria.</span>
          <button
            type="button"
            onClick={() => go('admin')}
            style={{
              background: 'none',
              border: 'none',
              padding: '8px 0',
              minHeight: '44px',
              color: 'var(--accent-text)',
              fontSize: '0.875rem',
              cursor: 'pointer',
              textDecoration: 'underline',
              textUnderlineOffset: '4px',
            }}
          >
            Staff portal
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
