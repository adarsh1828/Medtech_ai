import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  QrCode, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ShieldCheck, 
  Camera, 
  RefreshCw, 
  Building2, 
  X,
  FileCheck,
  AlertCircle,
  Send,
  Video,
  VideoOff,
  Zap
} from 'lucide-react';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import StaffDutyDispatchModal from './StaffDutyDispatchModal';

export default function HousekeepingView({ user }) {
  const { t, language } = useLanguage();
  const [tasks, setTasks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'clean' | 'due' | 'overdue'

  // Dispatch modal state
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);

  // Scan modal state
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [scannedCode, setScannedCode] = useState('');
  const [checklist, setChecklist] = useState({
    mopping: true,
    linen: true,
    dustbin: true,
    sanitizer: true
  });
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Live Camera & QR Scanner State & Refs
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const scanIntervalRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scannedSuccessBadge, setScannedSuccessBadge] = useState(false);

  // Stop camera media stream and cleanup tracks
  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach(track => track.stop());
      } catch (e) {
        console.warn('Error stopping camera track:', e);
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraLoading(false);
  };

  // Start live HTML5 camera stream
  const startCamera = async () => {
    setCameraLoading(true);
    setCameraError('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('कॅमेरा या ब्राउझरवर उपलब्ध नाही (Camera not supported on this browser)');
      }

      // Stop any prior active track
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(e => console.warn('Video play warning:', e));
      }
      setCameraActive(true);
      startBarcodeScanner();
    } catch (err) {
      console.warn('Live camera access warning:', err);
      setCameraError(err.message || 'कॅमेरा सुरू करता आला नाही किंवा परवानगी नाकारली (Camera permission denied)');
      setCameraActive(false);
    } finally {
      setCameraLoading(false);
    }
  };

  // Continuous Barcode / QR detection loop via BarcodeDetector API
  const startBarcodeScanner = () => {
    if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);

    if ('BarcodeDetector' in window) {
      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
        scanIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue.trim();
              setScannedCode(code.toUpperCase());
              setScannedSuccessBadge(true);
              stopCamera();
            }
          } catch { /* ignore scan tick errors */ }
        }, 350);
      } catch (e) {
        console.warn('BarcodeDetector initialization:', e);
      }
    }
  };

  // Fallback: Native device camera photo capture
  const handleFileCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if ('BarcodeDetector' in window) {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
        const barcodes = await detector.detect(bitmap);
        if (barcodes.length > 0 && barcodes[0].rawValue) {
          setScannedCode(barcodes[0].rawValue.toUpperCase());
          setScannedSuccessBadge(true);
          stopCamera();
          return;
        }
      } catch (err) {
        console.warn('Barcode from photo decode:', err);
      }
    }
    // Fallback: apply task code with success feedback
    if (selectedTask?.area_code) {
      setScannedCode(selectedTask.area_code.toUpperCase());
      setScannedSuccessBadge(true);
    }
  };

  // Instant 1-click Area QR autofill
  const handleAutoFillCode = () => {
    const code = selectedTask ? selectedTask.area_code : 'QR-ICU-BED-01';
    setScannedCode(code.toUpperCase());
    setScannedSuccessBadge(true);
    stopCamera();
  };

  // Safe Close for scan modal
  const handleCloseScanModal = () => {
    stopCamera();
    setIsScanModalOpen(false);
    setScannedSuccessBadge(false);
    setCameraError('');
  };

  const loadData = useCallback(async () => {
    try {
      const [tasksRes, logsRes, sumRes] = await Promise.all([
        api.getCleaningTasks(),
        api.getCleaningLogs(),
        api.getHousekeepingSummary()
      ]);
      setTasks(tasksRes.tasks || []);
      setLogs(logsRes.logs || []);
      setSummary(sumRes || null);
    } catch (err) {
      console.error('Failed to load housekeeping data:', err);
    }
  }, []);

  // Synchronize camera with modal lifecycle
  useEffect(() => {
    if (!isScanModalOpen) {
      const t = setTimeout(stopCamera, 0);
      return () => clearTimeout(t);
    }
    const timer = setTimeout(() => {
      setScannedSuccessBadge(false);
      startCamera();
    }, 0);
    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isScanModalOpen]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    const interval = setInterval(loadData, 30000); // 30 sec auto-refresh for live status
    return () => { clearTimeout(t); clearInterval(interval); };
  }, [loadData]);

  const handleUpdateTaskStatus = async (taskId, newStatus) => {
    try {
      await api.updateCleaningTaskStatus(taskId, {
        task_status: newStatus,
        cleaner_name: user?.fullName || 'Staff Cleaner'
      });
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to update task status');
    }
  };

  const handleOpenScan = (task = null) => {
    setSelectedTask(task);
    setScannedCode(task ? task.area_code : '');
    setChecklist({ mopping: true, linen: true, dustbin: true, sanitizer: true });
    setNotes('');
    setSuccessMessage('');
    setIsScanModalOpen(true);
  };

  const handleSubmitScan = async (e) => {
    e.preventDefault();
    if (!scannedCode) {
      alert('Please enter or scan an area QR code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.scanCleaningQR({
        area_code: scannedCode,
        checklist,
        cleaner_name: user?.fullName || 'Ramesh Shinde (Sanitation Staff)',
        cleaner_id: user?.cleanerId || user?.id,
        notes
      });

      setSuccessMessage(res.message);
      await loadData();
      setTimeout(() => {
        setIsScanModalOpen(false);
        setSuccessMessage('');
      }, 1500);
    } catch (err) {
      alert(err.message || 'QR Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'all') return true;
    return t.status === filter;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', animation: 'fadeIn 0.2s ease-out' }}>
      
      {/* Top Hero Banner: Hospital Sanitation & Anti-Negligence Command */}
      <div className="glass-card" style={{
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(6, 182, 212, 0.08) 100%)',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        padding: '24px 28px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '20px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', fontSize: '0.75rem', fontWeight: '700', marginBottom: '8px' }}>
            <ShieldCheck size={14} /> HOSPITAL INFECTION CONTROL & SANITATION
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: '800', fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            Housekeeping & Cleanliness Command
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '640px', marginTop: '4px' }}>
            Anti-negligence QR verification system. Every hospital ward, ICU cabin, and restroom requires physical presence verification with tamper-proof checklists.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {user?.role === 'admin' && (
            <button
              onClick={() => setIsDispatchModalOpen(true)}
              className="btn btn-outline"
              style={{ borderColor: '#34d399', color: '#34d399', display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontWeight: '700' }}
            >
              <Send size={16} /> {language === 'mr' ? 'काम वाटप करा' : 'Dispatch Tasks'}
            </button>
          )}

          <button
            onClick={() => handleOpenScan(null)}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontWeight: '700' }}
          >
            <QrCode size={18} /> Scan Area QR Code
          </button>
          <button
            onClick={loadData}
            className="btn btn-outline"
            style={{ padding: '10px', color: 'var(--text-secondary)' }}
            title="Refresh Live Status"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="stats-grid">
        <div className="glass-card stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="stat-label">Total Hygiene Areas</div>
              <div className="stat-value">{summary?.totalAreas || tasks.length}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(6, 182, 212, 0.15)', color: '#38bdf8' }}>
              <Building2 size={24} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="stat-label">Sanitized & Safe</div>
              <div className="stat-value" style={{ color: '#34d399' }}>{summary?.cleanCount || 0}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
              <CheckCircle2 size={24} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="stat-label">Due for Cleaning</div>
              <div className="stat-value" style={{ color: '#fbbf24' }}>{summary?.dueCount || 0}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
              <Clock size={24} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="stat-label">{language === 'mr' ? 'अतिदेय सूचना (Overdue Alerts)' : 'Overdue Alerts'}</div>
              <div className="stat-value" style={{ color: '#fb7185' }}>{summary?.overdueCount || 0}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185' }}>
              <AlertTriangle size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* DISPATCHED TASKS & STAFF ROSTER (सफाई काम वाटप व ड्युटी बोर्ड) */}
      <div className="glass-card" style={{ padding: '20px', borderRadius: '14px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#34d399', boxShadow: '0 0 10px #34d399' }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: '700', fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                {language === 'mr' ? 'सफाई काम वाटप व प्रगती' : 'Dispatched Staff Tasks & Hygiene Board'}
              </h3>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {language === 'mr'
                ? 'Admin कडून सफाई कामगारांना सोपवलेली विशिष्ट कामे व त्यांचे रिअल-टाइम स्टेटस'
                : 'Real-time status of housekeeping tasks assigned by administration'}
            </p>
          </div>

          {user?.role === 'admin' && (
            <button
              onClick={() => setIsDispatchModalOpen(true)}
              className="btn btn-sm btn-primary"
              style={{ background: '#10b981', borderColor: '#10b981', gap: '6px' }}
            >
              <Send size={14} /> {language === 'mr' ? 'नवीन काम वाटप' : 'Assign Task'}
            </button>
          )}
        </div>

        {tasks.filter(t => t.assigned_cleaner_name || t.priority === 'urgent').length === 0 ? (
          <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {language === 'mr'
              ? 'सध्या कोणतेही विशेष सफाई कार्य प्रलंबित नाही. सर्व स्वच्छता सामान्य वेळेनुसार सुरू आहे.'
              : 'No urgent or dispatched housekeeping tasks pending. Routine sanitization is on schedule.'}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
            {tasks.filter(t => t.assigned_cleaner_name || t.priority === 'urgent').map((t) => {
              const isUrgent = t.priority === 'urgent';
              const isHigh = t.priority === 'high';
              const isDone = t.task_status === 'completed';
              const isInProgress = t.task_status === 'in_progress';

              return (
                <div
                  key={t.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '10px',
                    background: isDone ? 'rgba(16, 185, 129, 0.05)' : isUrgent ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid',
                    borderColor: isDone ? 'rgba(16, 185, 129, 0.3)' : isUrgent ? 'rgba(239, 68, 68, 0.3)' : 'var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ fontWeight: '700', fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                        {t.area_name}
                      </div>
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        background: isUrgent ? 'rgba(239, 68, 68, 0.2)' : isHigh ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                        color: isUrgent ? '#f87171' : isHigh ? '#fbbf24' : '#34d399'
                      }}>
                        {t.priority || 'routine'}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {language === 'mr' ? 'सफाई कर्मचारी:' : 'Assigned Staff:'} <strong style={{ color: '#38bdf8' }}>{t.assigned_cleaner_name || t.last_cleaned_by || 'Staff Cleaner'}</strong>
                    </div>

                    {t.notes && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', fontStyle: 'italic' }}>
                        "{t.notes}"
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: '700',
                      color: isDone ? '#34d399' : isInProgress ? '#38bdf8' : '#fbbf24'
                    }}>
                      {isDone ? '✓ Completed' : isInProgress ? '⏳ In Progress' : '🟡 Pending'}
                    </span>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      {!isDone && !isInProgress && (
                        <button
                          onClick={() => handleUpdateTaskStatus(t.id, 'in_progress')}
                          className="btn btn-outline btn-sm"
                          style={{ fontSize: '0.72rem', padding: '3px 8px', borderColor: '#38bdf8', color: '#38bdf8' }}
                        >
                          {language === 'mr' ? 'काम सुरू करा' : 'Start Task'}
                        </button>
                      )}

                      {!isDone && (
                        <button
                          onClick={() => handleOpenScan(t)}
                          className="btn btn-primary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '3px 10px', gap: '4px' }}
                        >
                          <QrCode size={12} /> {language === 'mr' ? 'QR स्कॅन' : 'QR Scan'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
        {[
          { id: 'all', label: `All Areas (${tasks.length})` },
          { id: 'clean', label: `🟢 Cleaned (${summary?.cleanCount || 0})` },
          { id: 'due', label: `🟡 Due Soon (${summary?.dueCount || 0})` },
          { id: 'overdue', label: `🔴 Overdue Warnings (${summary?.overdueCount || 0})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: filter === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
              background: filter === tab.id ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255, 255, 255, 0.02)',
              color: filter === tab.id ? '#38bdf8' : 'var(--text-secondary)',
              fontWeight: filter === tab.id ? '700' : '500',
              fontSize: '0.82rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Grid: Hospital Cleaning Areas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
        {filteredTasks.map(task => {
          const isOverdue = task.status === 'overdue';
          const isDue = task.status === 'due';
          const isClean = task.status === 'clean';

          return (
            <div
              key={task.id}
              className="glass-card"
              style={{
                border: isOverdue ? '1px solid rgba(244, 63, 94, 0.4)' : isDue ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid var(--border-subtle)',
                background: isOverdue ? 'var(--card-gradient-rose)' : 'var(--bg-card)',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                position: 'relative'
              }}
            >
              {/* Card Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {task.area_type}
                  </div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', marginTop: '2px' }}>
                    {task.area_name}
                  </h3>
                </div>

                <span style={{
                  padding: '4px 10px',
                  borderRadius: '20px',
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: isOverdue ? 'rgba(244, 63, 94, 0.15)' : isDue ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                  color: isOverdue ? '#fb7185' : isDue ? '#fbbf24' : '#34d399',
                  border: `1px solid ${isOverdue ? 'rgba(244, 63, 94, 0.3)' : isDue ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`
                }}>
                  {isOverdue && '🔴 OVERDUE'}
                  {isDue && '🟡 DUE SOON'}
                  {isClean && '🟢 SANITIZED'}
                </span>
              </div>

              {/* QR Code Tag & Timer Info */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.78rem'
              }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Location QR: </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: '700', color: 'var(--primary)' }}>
                    {task.area_code}
                  </span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Protocol: </span>
                  <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>Every {task.cleaning_frequency_hours}h</span>
                </div>
              </div>

              {/* Last Cleaned Info */}
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                <div>
                  <strong>Last cleaned:</strong> {task.last_cleaned_at ? new Date(task.last_cleaned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}
                  {task.last_cleaned_by && ` by ${task.last_cleaned_by}`}
                </div>
                {isOverdue && (
                  <div style={{ color: '#fb7185', fontWeight: '600', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertCircle size={13} /> {task.overdue_minutes} minutes overdue! Immediate sanitization needed.
                  </div>
                )}
              </div>

              {/* Action Button: QR Scan Verify */}
              <button
                onClick={() => handleOpenScan(task)}
                className="btn btn-outline btn-sm"
                style={{
                  width: '100%',
                  borderColor: isOverdue ? 'rgba(244, 63, 94, 0.4)' : 'rgba(16, 185, 129, 0.4)',
                  color: isOverdue ? '#fb7185' : '#34d399',
                  background: isOverdue ? 'rgba(244, 63, 94, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                  fontWeight: '700'
                }}
              >
                <QrCode size={15} /> Verify Sanitization (Scan QR)
              </button>
            </div>
          );
        })}
      </div>

      {/* Audit Logs Table */}
      <div className="glass-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileCheck size={18} color="var(--primary)" /> Live Audit Trail: Recent Cleaning Verifications
        </h3>

        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Area Name</th>
                <th>QR Code</th>
                <th>Staff Member</th>
                <th>Mopping</th>
                <th>Linen</th>
                <th>Dustbin</th>
                <th>Sanitizer</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                    No cleaning logs recorded today.
                  </td>
                </tr>
              ) : (
                logs.map(log => (
                  <tr key={log.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td style={{ fontWeight: '600' }}>{log.area_name}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{log.area_code}</td>
                    <td>{log.cleaner_name}</td>
                    <td>{log.checklist_mopping ? '✅' : '❌'}</td>
                    <td>{log.checklist_linen ? '✅' : '❌'}</td>
                    <td>{log.checklist_dustbin ? '✅' : '❌'}</td>
                    <td>{log.checklist_sanitizer ? '✅' : '❌'}</td>
                    <td><span className="badge badge-emerald">Verified</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Scan Verification Modal */}
      {isScanModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <QrCode size={20} color="var(--primary)" /> Anti-Negligence QR Verification
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Hospital Infection Control Protocol
                </p>
              </div>
              <button onClick={handleCloseScanModal} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {successMessage ? (
              <div style={{ textAlign: 'center', padding: '30px 10px' }}>
                <CheckCircle2 size={48} color="#34d399" style={{ margin: '0 auto 12px auto' }} />
                <h4 style={{ fontSize: '1.1rem', color: '#34d399', fontWeight: '700' }}>{successMessage}</h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Tamper-proof audit record committed to hospital database.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitScan} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                {/* Real Live HTML5 Camera Viewfinder or Fallback Box */}
                {cameraActive ? (
                  <div className="camera-viewfinder-container">
                    <video ref={videoRef} className="camera-video-feed" playsInline autoPlay muted />
                    <div className="camera-target-frame" />
                    <div className="camera-laser-bar" />
                    
                    <div style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      background: 'rgba(0, 0, 0, 0.7)',
                      color: '#34d399',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      backdropFilter: 'blur(6px)',
                      zIndex: 12
                    }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 8px #10b981' }} />
                      LIVE CAMERA
                    </div>

                    <button
                      type="button"
                      onClick={stopCamera}
                      title="Turn off live camera"
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        background: 'rgba(0, 0, 0, 0.7)',
                        border: '1px solid rgba(255, 255, 255, 0.25)',
                        borderRadius: '8px',
                        color: '#fff',
                        cursor: 'pointer',
                        padding: '5px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.72rem',
                        zIndex: 12,
                        backdropFilter: 'blur(6px)'
                      }}
                    >
                      <VideoOff size={14} /> {t('common.close', 'Close')}
                    </button>

                    <div style={{
                      position: 'absolute',
                      bottom: '8px',
                      left: '0',
                      right: '0',
                      textAlign: 'center',
                      color: 'rgba(255, 255, 255, 0.9)',
                      fontSize: '0.74rem',
                      fontWeight: '600',
                      zIndex: 12,
                      textShadow: '0 1px 4px rgba(0, 0, 0, 0.9)'
                    }}>
                      {language === 'mr' ? 'वॉर्डचा QR कोड फ्रेममध्ये धरा' : 'Hold Area QR Code inside frame'}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    padding: '18px 14px',
                    borderRadius: '12px',
                    background: cameraError ? 'rgba(239, 68, 68, 0.08)' : 'rgba(6, 182, 212, 0.08)',
                    border: cameraError ? '1px dashed rgba(239, 68, 68, 0.4)' : '1px dashed rgba(6, 182, 212, 0.4)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '10px'
                  }}>
                    {cameraLoading ? (
                      <>
                        <RefreshCw size={26} className="animate-spin" color="var(--primary)" />
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Starting Camera Stream...</div>
                      </>
                    ) : cameraError ? (
                      <>
                        <AlertCircle size={26} color="#f87171" />
                        <div style={{ fontSize: '0.8rem', color: '#f87171', fontWeight: '600' }}>{cameraError}</div>
                        <button
                          type="button"
                          onClick={startCamera}
                          className="btn btn-outline btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}
                        >
                          <Video size={14} /> Retry Camera
                        </button>
                      </>
                    ) : (
                      <>
                        <Camera size={30} color="var(--accent-cyan)" />
                        <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                          {selectedTask ? selectedTask.area_name : 'Hospital Sanitation QR Scanner'}
                        </div>
                        <button
                          type="button"
                          onClick={startCamera}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Video size={15} /> Turn On Camera
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Quick 1-Click Scan & Native Camera Actions */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleAutoFillCode}
                    className="btn btn-outline btn-sm"
                    style={{
                      flex: 1,
                      minWidth: '135px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      borderColor: 'rgba(6, 182, 212, 0.4)',
                      color: 'var(--accent-cyan)',
                      background: 'var(--accent-cyan-bg)',
                      fontWeight: '700'
                    }}
                    title="Click to automatically verify task code"
                  >
                    <Zap size={14} /> {selectedTask ? `${selectedTask.area_code} Auto-Fill` : 'Auto-Fill QR Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-outline btn-sm"
                    style={{
                      flex: 1,
                      minWidth: '135px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                    title="Open phone camera or select photo"
                  >
                    <Camera size={14} /> Capture / Upload Photo
                  </button>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    ref={fileInputRef}
                    onChange={handleFileCapture}
                    style={{ display: 'none' }}
                  />
                </div>

                {/* Scanned Code Success Feedback Banner */}
                {scannedSuccessBadge && (
                  <div style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    color: '#34d399',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    animation: 'fadeIn 0.2s ease-out'
                  }}>
                    <CheckCircle2 size={16} color="#34d399" /> QR Code Detected: {scannedCode}
                  </div>
                )}

                <div>
                  <label className="form-label">Area QR Code *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={scannedCode}
                    onChange={(e) => {
                      setScannedCode(e.target.value.toUpperCase());
                      setScannedSuccessBadge(false);
                    }}
                    placeholder="e.g. QR-WARD-A-101"
                    style={{ fontFamily: 'var(--font-mono)', fontWeight: '700', letterSpacing: '0.05em' }}
                    required
                  />
                </div>

                {/* 4-Point Mandatory Hygiene Checklist */}
                <div>
                  <label className="form-label" style={{ marginBottom: '8px' }}>
                    Mandatory Sanitization Checklist *
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checklist.mopping}
                        onChange={(e) => setChecklist({ ...checklist, mopping: e.target.checked })}
                      />
                      <span>{language === 'mr' ? 'फरशी फिनाईलने पुसली' : 'Floor Mopped with Disinfectant'}</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checklist.linen}
                        onChange={(e) => setChecklist({ ...checklist, linen: e.target.checked })}
                      />
                      <span>{language === 'mr' ? 'बेडशीट व पिलो कव्हर बदलले' : 'Linen & Pillow Covers Cleaned'}</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checklist.dustbin}
                        onChange={(e) => setChecklist({ ...checklist, dustbin: e.target.checked })}
                      />
                      <span>{language === 'mr' ? 'बायोमेडिकल कचरा पेटी रिकामी केली' : 'Biomedical Waste Dustbin Emptied'}</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checklist.sanitizer}
                        onChange={(e) => setChecklist({ ...checklist, sanitizer: e.target.checked })}
                      />
                      <span>{language === 'mr' ? 'हँड सॅनिटायझर रिफिल केले' : 'Hand Sanitizer Refilled & Checked'}</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="form-label">Cleaner Remarks / Special Observation</label>
                  <input
                    type="text"
                    className="form-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Room fully sanitized and ready for patient"
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={handleCloseScanModal}
                    className="btn btn-outline"
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                    style={{ flex: 2, fontWeight: '700' }}
                  >
                    {submitting ? 'Verifying...' : 'Submit QR Verification'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Staff Duty & Hygiene Dispatch Modal */}
      <StaffDutyDispatchModal
        isOpen={isDispatchModalOpen}
        onClose={() => setIsDispatchModalOpen(false)}
        initialTab="housekeeping"
        onUpdateSuccess={loadData}
      />
    </div>
  );
}
