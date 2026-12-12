import React from 'react';
import { ArrowLeft, Compass, MessageCircle } from 'lucide-react';
import type { AppView } from '../types/halston';

interface NotFoundProps {
  missingPath?: string;
  onNavigate: (view: AppView) => void;
}

const NotFound: React.FC<NotFoundProps> = ({ missingPath, onNavigate }) => {
  return (
    <section
      className="container-narrow"
      style={{ paddingTop: '96px', paddingBottom: '96px' }}
      aria-labelledby="not-found-heading"
    >
      <div
        className="surface-muted"
        style={{ padding: '48px 32px', borderRadius: 'var(--radius-md)' }}
      >
        <p className="tabular-nums text-muted" style={{ fontSize: '0.875rem', marginBottom: '12px' }}>
          Page 404{missingPath ? ` (${missingPath})` : ''}
        </p>
        <h1 id="not-found-heading" className="heading-xl" style={{ marginBottom: '16px' }}>
          This residence or page could not be found.
        </h1>
        <p className="body-measure text-muted" style={{ marginBottom: '32px' }}>
          The link may have expired, or the listing is no longer published. Return home to tell
          Halston what you need, or browse verified stays across Abuja.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              window.history.replaceState({}, '', '/');
              onNavigate('home');
            }}
          >
            <ArrowLeft size={16} /> Back to Halston home
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              window.history.replaceState({}, '', '/');
              onNavigate('discover');
            }}
          >
            <Compass size={16} /> Browse verified stays
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              window.history.replaceState({}, '', '/');
              onNavigate('concierge');
            }}
          >
            <MessageCircle size={16} /> Talk to concierge
          </button>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
