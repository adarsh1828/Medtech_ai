import React, { Suspense, lazy, useState, useEffect } from 'react';
import { api, getStoredUser, setStoredUser, setStoredToken, removeStoredToken, removeStoredUser } from './api';
import { useLanguage } from './context/LanguageContext';
import Sidebar from './components/Sidebar';
import TopHeader from './components/TopHeader';
const DashboardView = lazy(() => import('./components/DashboardView'));
const AppointmentsView = lazy(() => import('./components/AppointmentsView'));
const BedsView = lazy(() => import('./components/BedsView'));
const DoctorsView = lazy(() => import('./components/DoctorsView'));
const PrescriptionsView = lazy(() => import('./components/PrescriptionsView'));
const LabReportsView = lazy(() => import('./components/LabReportsView'));
const AITriageView = lazy(() => import('./components/AITriageView'));
const BillingView = lazy(() => import('./components/BillingView'));
const OPDAssistantView = lazy(() => import('./components/OPDAssistantView'));
const LiveQueueView = lazy(() => import('./components/LiveQueueView'));
const GlobalSearchModal = lazy(() => import('./components/GlobalSearchModal'));
const BookAppointmentModal = lazy(() => import('./components/BookAppointmentModal'));
const ConsultationModal = lazy(() => import('./components/ConsultationModal'));
const OnboardDoctorModal = lazy(() => import('./components/OnboardDoctorModal'));
const EmergencySOSModal = lazy(() => import('./components/EmergencySOSModal'));
const AuthPage = lazy(() => import('./components/AuthPage'));
const NurseStationView = lazy(() => import('./components/NurseStationView'));
const HousekeepingView = lazy(() => import('./components/HousekeepingView'));
import { 
  Calendar, 
  FileText, 
  FlaskConical, 
  Receipt, 
  Sparkles, 
  BedDouble, 
  LayoutDashboard, 
  Tv, 
  Stethoscope,
  HeartPulse,
  QrCode,
  ShieldAlert,
  Clock
} from 'lucide-react';

function HospitalApp() {
  const { language } = useLanguage();
  const [user, setUser] = useState(() => getStoredUser());
  const [activeTab, setActiveTab] = useState(() => {
    const stored = getStoredUser();
    if (!stored) return 'dashboard';
    if (stored.role === 'staff') return 'opd-assistant';
    if (stored.role === 'nurse') return 'nurse-station';
    if (stored.role === 'cleaning') return 'housekeeping';
    if (stored.role === 'patient' || stored.role === 'doctor') return 'appointments';
    return 'dashboard';
  });
  const [hospitalInfo, setHospitalInfo] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('medtech_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('medtech_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setIsMobileMenuOpen(prev => !prev);
    } else {
      toggleSidebarCollapse();
    }
  };

  // Modals state
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [isConsultationOpen, setIsConsultationOpen] = useState(false);
  const [isOnboardDoctorOpen, setIsOnboardDoctorOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isEmergencyOpen, setIsEmergencyOpen] = useState(false);

  // Selection states for modal triggers
  const [activeConsultationAppt, setActiveConsultationAppt] = useState(null);
  const [preselectedDeptId, setPreselectedDeptId] = useState(null);
  const [preselectedDocId, setPreselectedDocId] = useState(null);
  const [preselectedReason, setPreselectedReason] = useState('');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState(null);

  // Key refresh trigger for data synchronization
  const [refreshKey, setRefreshKey] = useState(0);

  // Security Hardening: Inactivity Auto-Logout (15 mins total, 14 mins warning)
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState(60);
  const lastActiveTimeRef = React.useRef(Date.now());

  useEffect(() => {
    loadHospitalInfo();
    const stored = getStoredUser();
    if (!stored && user) {
      setUser(null);
    }


    // Global shortcut Ctrl+K for search
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Guard activeTab based on user role to prevent accessing unauthorized views
  useEffect(() => {
    if (!user) return;
    if (user.role === 'staff') {
      if (!['opd-assistant', 'appointments', 'live-queue'].includes(activeTab)) setActiveTab('opd-assistant');
    } else if (user.role === 'nurse') {
      const allowed = ['nurse-station', 'beds', 'prescriptions', 'lab-reports', 'opd-assistant'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('nurse-station');
      }
    } else if (user.role === 'cleaning') {
      const allowed = ['housekeeping'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('housekeeping');
      }
    } else if (user.role === 'patient') {
      const allowed = ['appointments', 'prescriptions', 'lab-reports', 'billing', 'ai-triage'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('appointments');
      }
    } else if (user.role === 'doctor') {
      const allowed = ['appointments', 'prescriptions', 'beds', 'lab-reports', 'ai-triage', 'nurse-station'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('appointments');
      }
    }
  }, [user, activeTab]);

  const loadHospitalInfo = async () => {
    try {
      const res = await api.getHospitalInfo();
      if (res?.hospital) {
        setHospitalInfo(res.hospital);
      }
    } catch (err) {
      console.error('Failed to load hospital info:', err);
    }
  };

  const handleLoginSuccess = (loggedUser, hospital) => {
    setUser(loggedUser);
    if (hospital) {
      setHospitalInfo(hospital);
    }
    if (loggedUser.role === 'staff') {
      setActiveTab('opd-assistant');
    } else if (loggedUser.role === 'nurse') {
      setActiveTab('nurse-station');
    } else if (loggedUser.role === 'cleaning') {
      setActiveTab('housekeeping');
    } else if (loggedUser.role === 'patient' || loggedUser.role === 'doctor') {
      setActiveTab('appointments');
    } else {
      setActiveTab('dashboard');
    }
    setRefreshKey(prev => prev + 1);
  };

  const handleQuickLogin = async (email, password) => {
    try {
      const res = await api.login(email, password);
      setStoredToken(res.token);
      setStoredUser(res.user);
      setUser(res.user);
      if (res.user.role === 'staff') {
        setActiveTab('opd-assistant');
      } else if (res.user.role === 'nurse') {
        setActiveTab('nurse-station');
      } else if (res.user.role === 'cleaning') {
        setActiveTab('housekeeping');
      } else if (res.user.role === 'patient' || res.user.role === 'doctor') {
        setActiveTab('appointments');
      } else {
        setActiveTab('dashboard');
      }
      setRefreshKey(prev => prev + 1);
    } catch (err) {
      console.error('Quick demo login error:', err);
    }
  };

  const handleLogout = () => {
    removeStoredToken();
    removeStoredUser();
    setUser(null);
    setShowIdleWarning(false);
    setActiveTab('dashboard');
  };

  const handleExtendSession = () => {
    lastActiveTimeRef.current = Date.now();
    setShowIdleWarning(false);
  };

  // Inactivity Auto-Logout Hook
  useEffect(() => {
    if (!user) return;

    lastActiveTimeRef.current = Date.now();

    const handleUserActivity = () => {
      // If warning modal is not displayed, register activity
      if (!showIdleWarning) {
        lastActiveTimeRef.current = Date.now();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(evt => window.addEventListener(evt, handleUserActivity, { passive: true }));

    const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 mins
    const WARNING_TIMEOUT = 14 * 60 * 1000;    // 14 mins

    const checkInterval = setInterval(() => {
      const idleTime = Date.now() - lastActiveTimeRef.current;
      if (idleTime >= INACTIVITY_TIMEOUT) {
        setShowIdleWarning(false);
        handleLogout();
      } else if (idleTime >= WARNING_TIMEOUT) {
        setShowIdleWarning(true);
        const remainingSecs = Math.max(0, Math.ceil((INACTIVITY_TIMEOUT - idleTime) / 1000));
        setIdleSecondsRemaining(remainingSecs);
      } else {
        if (showIdleWarning) {
          setShowIdleWarning(false);
        }
      }
    }, 1000);

    return () => {
      events.forEach(evt => window.removeEventListener(evt, handleUserActivity));
      clearInterval(checkInterval);
    };
  }, [user, showIdleWarning]);

  const handleOpenConsultation = (appt) => {
    setActiveConsultationAppt(appt);
    setIsConsultationOpen(true);
  };

  const handleBookWithDoctor = (doc) => {
    setPreselectedDeptId(doc.department_id);
    setPreselectedDocId(doc.id);
    setPreselectedReason('');
    setIsBookOpen(true);
  };

  const handleBookWithDepartment = (triageData) => {
    if (typeof triageData === 'object' && triageData !== null) {
      setPreselectedDeptId(triageData.deptId || null);
      setPreselectedDocId(null);
      setPreselectedReason(triageData.reason || '');
    } else {
      setPreselectedDeptId(triageData);
      setPreselectedDocId(null);
      setPreselectedReason('');
    }
    setIsBookOpen(true);
  };

  const handleOpenPrescriptionView = (appointmentId) => {
    setSelectedPrescriptionId(appointmentId);
    setActiveTab('prescriptions');
  };

  const triggerDataRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  // If user is not logged in, display full-screen AuthPage
  if (!user) {
    return (
      <Suspense fallback={<div className="content-inner">Loading MedTech AI…</div>}>
        <AuthPage
          onLoginSuccess={handleLoginSuccess}
          hospitalInfo={hospitalInfo}
        />
      </Suspense>
    );
  }

  return (
    <div className="app-container">
      {/* Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        hospitalInfo={hospitalInfo}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
      />

      {/* Main Content Area */}
      <div className="main-content">
        <TopHeader
          user={user}
          onQuickLogin={handleQuickLogin}
          onLogout={handleLogout}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenEmergency={() => setIsEmergencyOpen(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          onOpenBookModal={() => {
            setPreselectedDeptId(null);
            setPreselectedDocId(null);
            setIsBookOpen(true);
          }}
        />

        <main className="content-inner" key={refreshKey}>
          <Suspense fallback={<div className="opd-notice">Loading module…</div>}>
          {activeTab === 'opd-assistant' && ['admin','staff','nurse'].includes(user?.role) && <OPDAssistantView user={user} />}

          {activeTab === 'dashboard' && user?.role === 'admin' && (
            <DashboardView
              user={user}
              setActiveTab={setActiveTab}
              onOpenBookModal={() => setIsBookOpen(true)}
              onOpenEmergency={() => setIsEmergencyOpen(true)}
            />
          )}

          {activeTab === 'live-queue' && ['admin', 'staff'].includes(user?.role) && (
            <LiveQueueView
              user={user}
              hospitalInfo={hospitalInfo}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              user={user}
              hospitalInfo={hospitalInfo}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsView
              user={user}
              onOpenBookModal={() => setIsBookOpen(true)}
              onOpenConsultation={handleOpenConsultation}
              onOpenPrescription={handleOpenPrescriptionView}
            />
          )}

          {activeTab === 'beds' && (
            <BedsView
              user={user}
            />
          )}

          {activeTab === 'doctors' && user?.role === 'admin' && (
            <DoctorsView
              user={user}
              hospitalInfo={hospitalInfo}
              onBookWithDoctor={handleBookWithDoctor}
              onOpenOnboardDoctor={() => setIsOnboardDoctorOpen(true)}
            />
          )}

          {activeTab === 'prescriptions' && (
            <PrescriptionsView
              user={user}
              selectedPrescriptionId={selectedPrescriptionId}
              hospitalInfo={hospitalInfo}
            />
          )}

          {activeTab === 'lab-reports' && (
            <LabReportsView
              user={user}
            />
          )}

          {activeTab === 'ai-triage' && (
            <AITriageView
              onBookWithDepartment={handleBookWithDepartment}
            />
          )}

          {activeTab === 'nurse-station' && (
            <NurseStationView
              user={user}
              hospitalInfo={hospitalInfo}
            />
          )}

          {activeTab === 'housekeeping' && (
            <HousekeepingView
              user={user}
              hospitalInfo={hospitalInfo}
            />
          )}

          {/* Safe fallback for any unmatched or restricted activeTab */}
          {((activeTab === 'dashboard' && user?.role !== 'admin') ||
            (activeTab === 'live-queue' && !['admin','staff'].includes(user?.role)) ||
            (activeTab === 'doctors' && user?.role !== 'admin')) && (
            <AppointmentsView
              user={user}
              onOpenBookModal={() => setIsBookOpen(true)}
              onOpenConsultation={handleOpenConsultation}
              onOpenPrescription={handleOpenPrescriptionView}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Modals */}
      <Suspense fallback={null}>
        {isSearchOpen && (
          <GlobalSearchModal
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {isOnboardDoctorOpen && (
          <OnboardDoctorModal
            isOpen={isOnboardDoctorOpen}
            onClose={() => setIsOnboardDoctorOpen(false)}
            onSuccess={() => {
              triggerDataRefresh();
              setActiveTab('doctors');
            }}
          />
        )}

        {isBookOpen && (
          <BookAppointmentModal
            isOpen={isBookOpen}
            onClose={() => {
              setIsBookOpen(false);
              setPreselectedReason('');
            }}
            user={user}
            preselectedDeptId={preselectedDeptId}
            preselectedDocId={preselectedDocId}
            preselectedReason={preselectedReason}
            onBookingSuccess={() => {
              triggerDataRefresh();
              setActiveTab('appointments');
            }}
          />
        )}

        {isConsultationOpen && (
          <ConsultationModal
            isOpen={isConsultationOpen}
            onClose={() => {
              setIsConsultationOpen(false);
              setActiveConsultationAppt(null);
            }}
            appointment={activeConsultationAppt}
            onSuccess={() => {
              triggerDataRefresh();
              setActiveTab('prescriptions');
            }}
          />
        )}

        {isEmergencyOpen && (
          <EmergencySOSModal
            isOpen={isEmergencyOpen}
            onClose={() => setIsEmergencyOpen(false)}
            hospitalInfo={hospitalInfo}
            user={user}
          />
        )}
      </Suspense>

      {/* Inactivity Auto-Logout Security Modal */}
      {showIdleWarning && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            borderRadius: '16px',
            padding: '28px',
            maxWidth: '460px',
            width: '100%',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7), 0 0 30px rgba(245, 158, 11, 0.25)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px'
          }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: 'rgba(245, 158, 11, 0.15)',
              border: '2px solid rgba(245, 158, 11, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Clock size={32} color="#fbbf24" />
            </div>

            <div>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', color: '#fbbf24', fontWeight: '800' }}>
                {language === 'mr' ? 'सत्र सुरक्षा चेतावणी (Auto-Logout Warning)' : 'Session Security Warning (Auto-Logout)'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                {language === 'mr'
                  ? 'सुरक्षा कारणास्तव, १४ मिनिटांपासून कोणतीही हालचाल नसल्याने तुमचे सत्र आपोआप बंद (Auto-Logout) होणार आहे.'
                  : 'For your security, your session will automatically sign out due to 14 minutes of inactivity.'}
              </p>
            </div>

            <div style={{
              background: 'rgba(245, 158, 11, 0.08)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              borderRadius: '12px',
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              <ShieldAlert size={20} color="#fbbf24" />
              <span style={{ fontSize: '0.92rem', color: '#fef08a', fontWeight: '700' }}>
                {language === 'mr'
                  ? `सत्र बंद होण्यास उर्वरित वेळ: ${idleSecondsRemaining} सेकंद`
                  : `Auto-logout in: ${idleSecondsRemaining} seconds`}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '8px' }}>
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-outline"
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  borderColor: 'rgba(244, 63, 94, 0.4)',
                  color: '#fb7185'
                }}
              >
                {language === 'mr' ? 'लॉगआउट करा' : 'Sign Out Now'}
              </button>
              <button
                type="button"
                onClick={handleExtendSession}
                className="btn btn-primary"
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  fontWeight: '700'
                }}
              >
                {language === 'mr' ? 'सत्र सुरू ठेवा' : 'Stay Signed In'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (Smartphones <= 768px) */}
      <nav className="mobile-bottom-nav">
        {['admin','staff','nurse'].includes(user?.role) && <button className={`mobile-nav-item ${activeTab === 'opd-assistant' ? 'active' : ''}`} onClick={() => setActiveTab('opd-assistant')}><Calendar size={18} /><span>OPD Desk</span></button>}

        {user?.role === 'patient' && (
          <>
            <button
              className={`mobile-nav-item ${activeTab === 'appointments' ? 'active' : ''}`}
              onClick={() => setActiveTab('appointments')}
            >
              <Calendar size={18} />
              <span>Visits</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`}
              onClick={() => setActiveTab('prescriptions')}
            >
              <FileText size={18} />
              <span>Rx</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'lab-reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('lab-reports')}
            >
              <FlaskConical size={18} />
              <span>Labs</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'billing' ? 'active' : ''}`}
              onClick={() => setActiveTab('billing')}
            >
              <Receipt size={18} />
              <span>Bills</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'ai-triage' ? 'active' : ''}`}
              onClick={() => setActiveTab('ai-triage')}
            >
              <Sparkles size={18} />
              <span>AI</span>
            </button>
          </>
        )}

        {user?.role === 'doctor' && (
          <>
            <button
              className={`mobile-nav-item ${activeTab === 'appointments' ? 'active' : ''}`}
              onClick={() => setActiveTab('appointments')}
            >
              <Calendar size={18} />
              <span>OPD</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`}
              onClick={() => setActiveTab('prescriptions')}
            >
              <FileText size={18} />
              <span>Rx</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'beds' ? 'active' : ''}`}
              onClick={() => setActiveTab('beds')}
            >
              <BedDouble size={18} />
              <span>Beds</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'lab-reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('lab-reports')}
            >
              <FlaskConical size={18} />
              <span>Labs</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'ai-triage' ? 'active' : ''}`}
              onClick={() => setActiveTab('ai-triage')}
            >
              <Sparkles size={18} />
              <span>AI</span>
            </button>
          </>
        )}

        {user?.role === 'admin' && (
          <>
            <button
              className={`mobile-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={18} />
              <span>Center</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'live-queue' ? 'active' : ''}`}
              onClick={() => setActiveTab('live-queue')}
            >
              <Tv size={18} />
              <span>Queue</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'appointments' ? 'active' : ''}`}
              onClick={() => setActiveTab('appointments')}
            >
              <Calendar size={18} />
              <span>OPD</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'billing' ? 'active' : ''}`}
              onClick={() => setActiveTab('billing')}
            >
              <Receipt size={18} />
              <span>Bills</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'doctors' ? 'active' : ''}`}
              onClick={() => setActiveTab('doctors')}
            >
              <Stethoscope size={18} />
              <span>Staff</span>
            </button>
          </>
        )}

        {user?.role === 'nurse' && (
          <>
            <button
              className={`mobile-nav-item ${activeTab === 'nurse-station' ? 'active' : ''}`}
              onClick={() => setActiveTab('nurse-station')}
            >
              <HeartPulse size={18} />
              <span>Station</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'beds' ? 'active' : ''}`}
              onClick={() => setActiveTab('beds')}
            >
              <BedDouble size={18} />
              <span>Beds</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`}
              onClick={() => setActiveTab('prescriptions')}
            >
              <FileText size={18} />
              <span>Rx Meds</span>
            </button>
            <button
              className={`mobile-nav-item ${activeTab === 'lab-reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('lab-reports')}
            >
              <FlaskConical size={18} />
              <span>Labs</span>
            </button>
          </>
        )}

        {user?.role === 'cleaning' && (
          <>
            <button
              className={`mobile-nav-item ${activeTab === 'housekeeping' ? 'active' : ''}`}
              onClick={() => setActiveTab('housekeeping')}
            >
              <QrCode size={18} />
              <span>QR Clean</span>
            </button>
          </>
        )}

      </nav>
    </div>
  );
}

// A dedicated TV / public OPD page has no staff navigation, stored-login access or inactivity logout.
export default function App() {
  if (new URLSearchParams(window.location.search).get('opdDisplay') === '1') {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    return (
      <main className="content-inner">
        <Suspense fallback={<div className="opd-notice">Loading Live OPD Display…</div>}>
          <LiveQueueView user={{role:'opd_display'}} displayToken={token || undefined} publicMode={!token} />
        </Suspense>
      </main>
    );
  }
  return <HospitalApp />;
}
