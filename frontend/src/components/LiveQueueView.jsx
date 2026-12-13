import React, { useEffect, useState } from 'react';
import { api } from '../api';
import LiveOPDTracker from './LiveOPDTracker';
import './opd.css';

export default function LiveQueueView({ user, displayToken, publicMode = false }) {
  const [snapshots, setSnapshots] = useState([]);
  const [period, setPeriod] = useState('morning');
  const [error, setError] = useState('');
  const [displayUrl, setDisplayUrl] = useState('');
  useEffect(() => {
    let disposed = false;
    let timer;
    const load = async () => {
      try {
        const result = publicMode
          ? await api.getPublicOPDDisplay(period)
          : await api.getOPDHallDisplay(period, displayToken);
        if (!disposed) { setSnapshots(result.doctors || []); setError(''); }
      } catch (e) { if (!disposed) setError(e.message); }
      finally { if (!disposed) timer = setTimeout(load, 6000); }
    };
    load();
    return () => { disposed = true; clearTimeout(timer); };
  }, [period, displayToken, publicMode]);
  return (
    <section className="opd-desk" style={publicMode ? { maxWidth: '1240px', margin: '0 auto', padding: '24px 16px' } : undefined}>
      <div className="opd-row">
        <div>
          <h2 style={{ margin: 0 }}>Live OPD Hall Display</h2>
          <p className="opd-muted" style={{ margin: '4px 0 0' }}>Follow the called token and cabin. Patient names and clinical data stay private.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {!displayToken && (
            <label style={{ minWidth: '200px' }}>
              Session
              <select value={period} onChange={e => setPeriod(e.target.value)}>
                <option value="morning">Morning / AM</option>
                <option value="evening">Afternoon &amp; evening / PM</option>
              </select>
            </label>
          )}
          <button
            className="btn btn-outline"
            onClick={() => {
              const req = document.documentElement.requestFullscreen?.();
              req?.catch(() => setError('Fullscreen is unavailable in this browser.'));
            }}
          >
            Fullscreen
          </button>
          {publicMode && (
            <a className="btn btn-primary" href="/">
              Back to Portal Login
            </a>
          )}
        </div>
      </div>

      {!displayToken && !publicMode && (
        <div className="opd-row">
          <button
            className="btn btn-outline"
            onClick={async () => {
              try {
                const result = await api.createOPDDisplayToken(period);
                setDisplayUrl(`${window.location.origin}/?opdDisplay=1#token=${encodeURIComponent(result.token)}`);
              } catch (e) { setError(e.message); }
            }}
          >
            Create read-only TV link
          </button>
          {displayUrl && (
            <a className="btn btn-primary" href={displayUrl} target="_blank" rel="noreferrer">
              Open dedicated TV display
            </a>
          )}
        </div>
      )}

      {error && <div role="alert" className="opd-notice opd-warning">{error}</div>}
      {!snapshots.length && !error && <div className="opd-notice">Loading live OPD queue…</div>}
      <div className="opd-grid">
        {snapshots.map(item => (
          <LiveOPDTracker
            key={`${item.doctor.id}:${period}`}
            user={user}
            displayToken={displayToken}
            displayOnly
            doctorId={item.doctor.id}
            period={period}
            snapshotData={item}
          />
        ))}
      </div>
    </section>
  );
}
