import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Clock, Volume2, VolumeX, Stethoscope, UserCheck, Bot, Play, Pause, SkipForward, CheckCircle2, RotateCcw } from 'lucide-react';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import './opd.css';

export default function LiveOPDTracker({ user, onOpenPrescription, onBotUpdated, displayToken, displayOnly = false, doctorId: fixedDoctorId, period: fixedPeriod, snapshotData = null }) {
  const { t, currentLangMeta } = useLanguage();
  const [fetchedData, setFetchedData] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [period, setPeriod] = useState('');
  const [error, setError] = useState('');
  const [botBusy, setBotBusy] = useState(false);
  const [botFeedback, setBotFeedback] = useState('');
  const [fetchedUpdated, setFetchedUpdated] = useState(null);
  const [sound, setSound] = useState(false);
  const lastCall = useRef(null);
  const audioContext = useRef(null);
  const soundRef = useRef(false);
  const isPatient = user?.role === 'patient';
  const isDoctor = user?.role === 'doctor';
  const canControlBot = ['doctor', 'admin', 'staff', 'nurse'].includes(user?.role) && !displayOnly;
  const selectedDoctor = fixedDoctorId || doctorId;
  const selectedPeriod = fixedPeriod || period;
  const data = snapshotData || fetchedData;
  const updated = snapshotData?.server_time ? new Date(snapshotData.server_time) : fetchedUpdated;

  const checkChime = useCallback((result) => {
    const current = result?.currently_consulting;
    const key = ['called', 'in_consultation'].includes(current?.queue_state) && current?.called_at && result.session?.state === 'running'
      ? `${result.session.id}:${current.id}:${current.called_at}`
      : '';
    if (key && lastCall.current && key !== lastCall.current && soundRef.current) {
      if (audioContext.current) {
        const context = audioContext.current;
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.frequency.value = 587;
        gain.gain.setValueAtTime(.15, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .7);
        osc.connect(gain); gain.connect(context.destination);
        osc.start(); osc.stop(context.currentTime + .7);
      }
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(
            `Token number ${current.token_number}, please report to ${result.doctor?.room_number || 'doctor cabin'}.`
          );
          utterance.lang = currentLangMeta?.speechLocale || 'en-IN';
          utterance.rate = 0.95;
          window.speechSynthesis.speak(utterance);
        }
      } catch {
        // Ignore speech synthesis errors on unsupported browsers
      }
    }
    if (key) lastCall.current = key;
    else if (lastCall.current === null) lastCall.current = 'initial';
  }, [currentLangMeta]);

  useEffect(() => {
    if (snapshotData) checkChime(snapshotData);
  }, [snapshotData, checkChime]);

  useEffect(() => {
    if (displayOnly || isDoctor || snapshotData) return;
    let disposed = false;
    api.getOPDDoctors().then(result => !disposed && setDoctors(result.doctors)).catch(e => !disposed && setError(e.message));
    return () => { disposed = true; };
  }, [displayOnly, isDoctor, snapshotData]);
  useEffect(() => {
    if (snapshotData) return;
    let disposed = false;
    let timer;
    lastCall.current = null;
    const load = async () => {
      try {
        const result = await api.getOPDTracker(selectedDoctor, selectedPeriod, displayToken);
        if (disposed) return;
        setFetchedData(result); setFetchedUpdated(new Date()); setError('');
        checkChime(result);
      } catch (e) { if (!disposed) setError(e.message); }
      finally { if (!disposed) timer = setTimeout(load, 6000); }
    };
    const kick = setTimeout(() => {
      setFetchedData(null); setError(''); setFetchedUpdated(null);
      load();
    }, 0);
    return () => { disposed = true; clearTimeout(kick); clearTimeout(timer); };
  }, [selectedDoctor, selectedPeriod, displayToken, snapshotData, checkChime]);
  useEffect(() => () => { audioContext.current?.close(); }, []);
  const toggleSound = async () => {
    try {
      if (!sound) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        audioContext.current ||= new Audio();
        await audioContext.current.resume();
      }
      soundRef.current = !sound; setSound(!sound);
    } catch { setError('Enable sound through your browser audio settings.'); }
  };
  const session = data?.session;
  const own = data?.patient_appointment;
  const current = data?.currently_consulting;
  const waiting = data?.queue_list.filter(q => q.queue_state === 'waiting') || [];
  const booked = data?.queue_list.filter(q => q.queue_state === 'booked') || [];
  const nextQueued = waiting[0] || booked[0] || null;
  const running = session?.state === 'running';

  const runBotAction = async (action) => {
    if (botBusy || !data) return;
    setBotBusy(true);
    setError('');
    setBotFeedback('');
    try {
      const updatedSnapshot = await api.opdBotAdvance({
        doctor_id: data.doctor?.id || selectedDoctor || undefined,
        period: session?.period || selectedPeriod || undefined,
        action
      });
      setFetchedData(updatedSnapshot);
      setFetchedUpdated(new Date());
      checkChime(updatedSnapshot);
      if (action === 'complete_next') {
        const nextTok = updatedSnapshot.currently_consulting?.token_number;
        setBotFeedback(nextTok ? `Bot updated: Token #${nextTok} is now in cabin.` : 'Visit completed. Queue is currently clear.');
      } else if (action === 'skip_next') {
        const nextTok = updatedSnapshot.currently_consulting?.token_number;
        setBotFeedback(nextTok ? `Skipped previous token. Token #${nextTok} called next.` : 'Previous token skipped.');
      } else if (action === 'pause') {
        setBotFeedback('OPD paused by Bot. Current patient preserved.');
      } else if (action === 'resume') {
        setBotFeedback('OPD resumed by Bot.');
      }
      onBotUpdated?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBotBusy(false);
    }
  };

  const runPatientCheckIn = async (action) => {
    if (botBusy || !own) return;
    setBotBusy(true);
    setError('');
    setBotFeedback('');
    try {
      const updatedSnapshot = await api.opdPatientCheckIn(own.id, action);
      setFetchedData(updatedSnapshot);
      setFetchedUpdated(new Date());
      setBotFeedback(action === 'return' ? 'Welcome back! You have been rejoined to the queue.' : 'Checked in! You are now in the waiting queue.');
      onBotUpdated?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBotBusy(false);
    }
  };
  const statusText = !session
    ? t('common.loading', 'Loading OPD')
    : session.state === 'paused'
    ? t('opd.paused', 'Doctor temporarily unavailable · OPD paused')
    : session.state === 'closed'
    ? t('opd.closed', 'OPD session closed')
    : session.state === 'not_started'
    ? t('opd.notStarted', 'OPD has not started')
    : t('opd.running', 'OPD running');
  const patientStatus = !own ? 'No appointment in this session' : own.queue_state === 'booked' ? 'Please check in with the OPD assistant on arrival' : own.queue_state === 'skipped' ? 'You were absent when called. Report to the assistant to rejoin.' : own.queue_state === 'called' ? 'Your token has been called. Please report to the cabin.' : own.queue_state === 'cancelled' ? 'Appointment cancelled' : own.queue_state === 'completed' ? 'Visit finished' : own.queue_state === 'in_consultation' ? (running ? 'Your consultation is in progress' : 'Your consultation is interrupted and preserved') : `Ahead of you: ${data.patients_ahead} patients. Follow the serving order below.`;
  return <section className="opd-desk opd-card" aria-label="Live OPD tracker">
    <div className="opd-row">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <Activity size={20} color="var(--primary)" />
        <h3 style={{ margin: 0 }}>{displayOnly ? data?.doctor?.full_name || 'Doctor' : t('opd.trackerTitle', 'Live OPD Tracker')}</h3>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span className="opd-muted">{updated ? `Updated ${updated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Connecting…'}</span>
        {running && <span className="opd-live-pill"><span className="opd-live-dot" /> {t('brand.live', 'Live')}</span>}
        <button className="btn btn-outline btn-sm" onClick={toggleSound} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
          <span>{sound ? t('opd.muteChime', 'Mute chime') : t('opd.enableChime', 'Enable chime')}</span>
        </button>
      </div>
    </div>
    {!displayOnly && <div className="opd-row">{!isDoctor && <label>Doctor<select value={doctorId} onChange={e => { setDoctorId(e.target.value); setPeriod(''); }}><option value="">{isPatient ? 'My appointment today' : 'Select doctor'}</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select></label>}<label>Session<select value={period} onChange={e => setPeriod(e.target.value)}><option value="">{isPatient ? 'My appointment session' : isDoctor ? 'Active / current session' : 'Morning'}</option><option value="morning">Morning / AM</option><option value="evening">Afternoon & evening / PM</option></select></label></div>}
    {error && <div className="opd-notice opd-warning" role="alert">{error}</div>}
    {botFeedback && !error && <div className="opd-notice" role="status">{botFeedback}</div>}
    <div className={`opd-notice ${!running ? 'opd-warning' : ''}`}><strong>{statusText}</strong>{session?.state === 'paused' && <p>{session.expected_return ? `${Date.parse(session.expected_return) < Date.parse(data.server_time) ? 'Return delayed. Previous estimate:' : 'Expected return:'} ${new Date(session.expected_return).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}. Waiting for staff confirmation.` : 'Return time not confirmed. Waiting estimate is unavailable.'}</p>}{session?.state === 'closed' && <p>Contact reception to arrange another session for a pending visit.</p>}</div>
    {data && canControlBot && session?.state !== 'closed' && (
      <div
        className="opd-doctor-bar"
        style={{
          background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.1) 0%, rgba(16, 185, 129, 0.08) 100%)',
          border: '1px solid rgba(37, 99, 235, 0.28)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div className="opd-stat-icon" style={{ background: '#2563eb', color: '#ffffff', width: '38px', height: '38px', borderRadius: '10px' }}>
            <Bot size={20} />
          </div>
          <div>
            <div style={{ fontWeight: '800', fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              {t('opd.botTitle', 'OPD Auto-Pilot Bot')} {running ? '• Active' : session?.state === 'paused' ? '• Paused' : '• Ready'}
            </div>
            <div className="opd-muted">
              {current
                ? `Active Token #${current.token_number}${nextQueued ? ` · Next waiting: #${nextQueued.token_number}` : ' · Last token in queue'}`
                : nextQueued
                ? `Next ready token: #${nextQueued.token_number} (${waiting.length} checked-in, ${booked.length} booked)`
                : 'No waiting or booked tokens for this session yet'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {session?.state !== 'paused' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={botBusy || (!current && !nextQueued)}
              onClick={() => runBotAction('complete_next')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <CheckCircle2 size={15} />
              <span>
                {botBusy
                  ? 'Updating...'
                  : current
                  ? (nextQueued ? `Complete #${current.token_number} & Call #${nextQueued.token_number}` : `Complete #${current.token_number}`)
                  : (nextQueued ? `Start & Call #${nextQueued.token_number}` : 'Queue Clear')}
              </span>
            </button>
          )}
          {current && session?.state === 'running' && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={botBusy}
              onClick={() => runBotAction('skip_next')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <SkipForward size={14} />
              <span>Skip #{current.token_number} &amp; Next</span>
            </button>
          )}
          {session?.state === 'running' && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={botBusy}
              onClick={() => runBotAction('pause')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Pause size={14} />
              <span>Break / Pause</span>
            </button>
          )}
          {session?.state === 'paused' && (
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={botBusy}
              onClick={() => runBotAction('resume')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Play size={14} />
              <span>Resume OPD</span>
            </button>
          )}
        </div>
      </div>
    )}
    {data && isPatient && !displayOnly && own && session?.state !== 'closed' && ['booked', 'skipped'].includes(own.queue_state) && (
      <div className="opd-doctor-bar" style={{ border: '1px solid rgba(16, 185, 129, 0.35)', background: 'rgba(16, 185, 129, 0.08)' }}>
        <div>
          <strong style={{ fontSize: '0.92rem' }}>
            {own.queue_state === 'booked'
              ? t('opd.arrivedPrompt', 'Arrived at the hospital? Check in now')
              : t('opd.rejoinPrompt', 'Back at the hospital? Rejoin the queue')}
          </strong>
          <div className="opd-muted">
            {own.queue_state === 'booked'
              ? `Token #${own.token_number} — ${t('opd.arrivedHint', 'Click to enter the live waiting queue right away.')}`
              : `Token #${own.token_number} — ${t('opd.rejoinHint', 'Your original token number is preserved.')}`}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-emerald btn-sm"
          disabled={botBusy}
          onClick={() => runPatientCheckIn(own.queue_state === 'booked' ? 'arrive' : 'return')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          {own.queue_state === 'booked' ? <UserCheck size={15} /> : <RotateCcw size={15} />}
          <span>{botBusy ? t('common.loading', 'Updating...') : own.queue_state === 'booked' ? t('opd.arrivedBtn', 'I Have Arrived · Check In') : t('opd.rejoinBtn', 'I’m Back · Rejoin Queue')}</span>
        </button>
      </div>
    )}
    {data && <>
      <div className="opd-doctor-bar">
        <div className="opd-doctor-meta">
          <img src="/images/doctor-avatar.jpg" alt={data.doctor?.full_name || 'Attending Doctor'} className="opd-doctor-avatar" />
          <div>
            <div style={{ fontWeight: '700', fontSize: '1.02rem', color: 'var(--text-primary)' }}>{data.doctor?.full_name}</div>
            <div className="opd-muted">{data.doctor?.specialization} · {data.doctor?.room_number || 'Cabin'}</div>
          </div>
        </div>
        <div className="opd-muted" style={{ fontWeight: '600' }}>
          {session.period === 'evening' ? 'PM Session' : 'AM Session'} · {session.session_date}
        </div>
      </div>

      <div className="opd-grid">
        <div className="opd-stat-card">
          <div className="opd-stat-icon" style={{ background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb' }}>
            <Stethoscope size={20} />
          </div>
          <div>
            <span className="opd-muted">{!running && current ? 'Preserved patient' : current?.queue_state === 'called' ? 'Called token · report to cabin' : t('opd.inCabin', 'Currently in cabin')}</span>
            <strong className="opd-metric">{current ? `#${current.token_number}` : '—'}</strong>
            <p className="opd-muted" style={{ margin: 0 }}>{!current ? 'No patient currently called or in consultation' : current.queue_state === 'called' ? 'Awaiting patient entry' : running ? 'Consultation in progress' : 'Consultation interrupted'}</p>
          </div>
        </div>

        <div className="opd-stat-card">
          <div className="opd-stat-icon" style={{ background: 'rgba(14, 165, 233, 0.14)', color: '#0284c7' }}>
            <UserCheck size={20} />
          </div>
          <div>
            <span className="opd-muted">{isPatient && !displayOnly ? t('opd.yourToken', 'Your token') : t('opd.nextWaiting', 'Next waiting token')}</span>
            <strong className="opd-metric">{isPatient && !displayOnly ? own ? `#${own.token_number}` : '—' : data.next_waiting ? `#${data.next_waiting.token_number}` : '—'}</strong>
            <p className="opd-muted" style={{ margin: 0 }}>{isPatient && !displayOnly ? patientStatus : `${waiting.length} checked-in patients waiting`}</p>
          </div>
        </div>

        {isPatient && !displayOnly && (
          <div className="opd-stat-card">
            <div className="opd-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#059669' }}>
              <Clock size={20} />
            </div>
            <div>
              <span className="opd-muted">{t('opd.estWait', 'Estimated wait')}</span>
              <strong className="opd-metric">{data.estimated_wait_range ? `~ ${data.estimated_wait_range[0]}–${data.estimated_wait_range[1]} min` : 'Awaiting update'}</strong>
              <p className="opd-muted" style={{ margin: 0 }}>{own?.queue_state === 'waiting' && running ? 'Approximate; consultation times may vary.' : 'An estimate appears once you are checked in and OPD is running.'}</p>
            </div>
          </div>
        )}
      </div>

      {isPatient && !displayOnly && own && !['cancelled','skipped'].includes(own.queue_state) && (
        <div className="opd-stepper">
          {[
            t('opd.stepBooked', 'Token booked'),
            t('opd.stepWaiting', 'Checked in / waiting'),
            t('opd.stepInCabin', 'In cabin'),
            t('opd.stepDone', 'Visit finished')
          ].map((step,index) => {
            const stepNum = index + 1;
            const stateClass = data.journey_step > stepNum ? 'done' : data.journey_step === stepNum ? 'current' : '';
            return (
              <div className={`opd-step ${stateClass}`} key={stepNum}>
                <div className="opd-step-node">{stepNum}</div>
                <span style={{ fontSize: '0.78rem', fontWeight: data.journey_step === stepNum ? '700' : '600', color: 'var(--text-primary)' }}>{step}</span>
              </div>
            );
          })}
        </div>
      )}

      <div>
        <strong style={{ fontSize: '0.88rem' }}>{t('opd.servingOrder', 'Actual serving order')}</strong>
        <div className="opd-track">
          {waiting.slice(0, 10).map((q,index) => <span key={q.id}>{index + 1}. Token #{q.token_number}</span>)}
          {!waiting.length && <p className="opd-muted">No checked-in patients waiting.</p>}
        </div>
      </div>
      {isPatient && own?.queue_state === 'completed' && <p>{own.prescription_id ? <button className="btn btn-primary" onClick={() => onOpenPrescription?.(own.id)}>View prescription</button> : 'Visit finished · prescription has not been issued yet.'}</p>}
    </>}
  </section>;
}
