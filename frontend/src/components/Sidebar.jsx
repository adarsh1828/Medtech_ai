import React from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  BedDouble, 
  Stethoscope, 
  FileText, 
  FlaskConical, 
  Sparkles, 
  HeartPulse,
  Receipt,
  Tv,
  UserCheck,
  Shield,
  X,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Sidebar({ 
  activeTab, 
  setActiveTab, 
  user, 
  hospitalInfo, 
  isMobileOpen, 
  onCloseMobile,
  isCollapsed,
  onToggleCollapse
}) {
  const { t } = useLanguage();

  const userRole = user?.role || 'patient';

  const allNavItems = [
    { id: 'opd-assistant', label: 'OPD Assistant Desk', icon: UserCheck, roles: ['admin','staff','nurse'] },
    { 
      id: 'dashboard', 
      label: t('nav.dashboard', 'Command Center'), 
      icon: LayoutDashboard,
      roles: ['admin'] 
    },
    { 
      id: 'live-queue', 
      label: t('nav.liveQueue', 'Live OPD Queue TV'), 
      icon: Tv, 
      badge: 'LIVE',
      roles: ['admin','staff']
    },
    { 
      id: 'billing', 
      label: userRole === 'patient' 
        ? t('nav.myBilling', 'My Bills & Receipts') 
        : t('nav.billing', 'Billing & Invoices'), 
      icon: Receipt,
      roles: ['admin', 'patient']
    },
    { 
      id: 'appointments', 
      label: userRole === 'patient' 
        ? t('nav.myAppointments', 'My Appointments & Health') 
        : userRole === 'doctor' 
        ? t('nav.opdQueue', 'OPD Queue & Consultations') 
        : t('nav.appointments', 'Appointments & OPD'), 
      icon: Calendar,
      roles: ['admin', 'doctor', 'patient', 'staff']
    },
    { 
      id: 'nurse-station', 
      label: t('nav.nurseStation', 'Nurse Station & Meds'), 
      icon: HeartPulse, 
      badge: 'CLINICAL',
      roles: ['nurse', 'admin', 'doctor']
    },
    { 
      id: 'housekeeping', 
      label: t('nav.housekeeping', 'Housekeeping & QR Audits'), 
      icon: Sparkles, 
      badge: 'HYGIENE',
      roles: ['cleaning', 'admin']
    },
    { 
      id: 'beds', 
      label: t('nav.beds', 'Ward & Inpatient Beds'), 
      icon: BedDouble,
      roles: ['admin', 'doctor', 'nurse']
    },
    { 
      id: 'doctors', 
      label: t('nav.doctors', 'Medical Staff Directory'), 
      icon: Stethoscope,
      roles: ['admin']
    },
    { 
      id: 'prescriptions', 
      label: userRole === 'patient' 
        ? t('nav.myPrescriptions', 'My Prescriptions') 
        : t('nav.prescriptions', 'Prescriptions & Rx'), 
      icon: FileText,
      roles: ['admin', 'doctor', 'patient', 'nurse']
    },
    { 
      id: 'lab-reports', 
      label: userRole === 'patient' 
        ? t('nav.myLabReports', 'My Lab Reports') 
        : t('nav.labReports', 'Diagnostic Labs'), 
      icon: FlaskConical,
      roles: ['admin', 'doctor', 'patient', 'nurse']
    },
    { 
      id: 'ai-triage', 
      label: t('nav.aiTriage', 'AI Clinical Triage'), 
      icon: Sparkles, 
      badge: 'AI',
      roles: ['admin', 'doctor', 'patient']
    },
  ];

  const navItems = allNavItems.filter(item => item.roles.includes(userRole));

  const getRoleSectionHeader = () => {
    switch (userRole) {
      case 'staff':
        return 'OPD ASSISTANT DESK';
      case 'patient':
        return t('brand.patientPortal', 'PATIENT HEALTH PORTAL');
      case 'doctor':
        return t('brand.doctorStation', 'PHYSICIAN CLINICAL STATION');
      case 'nurse':
        return t('nav.nurseStation', 'NURSE CLINICAL STATION');
      case 'cleaning':
        return t('nav.housekeeping', 'HOUSEKEEPING & SANITATION');
      case 'admin':
      default:
        return t('brand.adminCommand', 'HOSPITAL COMMAND CENTER');
    }
  };

  const getRoleBadge = (role) => {
    switch(role) {
      case 'staff':
        return <span className="badge badge-cyan">OPD ASSISTANT</span>;
      case 'admin':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '4px',
            background: 'rgba(244, 63, 94, 0.15)',
            border: '1px solid rgba(244, 63, 94, 0.3)',
            color: '#fb7185',
            fontWeight: '700'
          }}>
            <Shield size={11} /> ADMIN
          </span>
        );
      case 'doctor':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '4px',
            background: 'rgba(6, 182, 212, 0.15)',
            border: '1px solid rgba(6, 182, 212, 0.3)',
            color: '#38bdf8',
            fontWeight: '700'
          }}>
            <Stethoscope size={11} /> DOCTOR
          </span>
        );
      case 'nurse':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '4px',
            background: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            color: '#818cf8',
            fontWeight: '700'
          }}>
            <HeartPulse size={11} /> NURSE
          </span>
        );
      case 'cleaning':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '4px',
            background: 'rgba(245, 158, 11, 0.15)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#fbbf24',
            fontWeight: '700'
          }}>
            <Sparkles size={11} /> CLEANING
          </span>
        );
      case 'patient':
      default:
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '4px',
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#34d399',
            fontWeight: '700'
          }}>
            <UserCheck size={11} /> PATIENT
          </span>
        );
    }
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="sidebar-overlay"
          onClick={onCloseMobile}
        />
      )}

      <aside className={`app-sidebar ${isCollapsed ? 'sidebar-collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}>
        {/* Brand Header */}
        <div style={{
          padding: isCollapsed ? '16px 8px' : '20px 18px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          position: 'relative'
        }}>
          {/* MedTech AI Brand Mark & Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: isCollapsed ? '5px' : '5px 10px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.14)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
              fontSize: '0.78rem',
              fontWeight: '800',
              color: '#ffffff',
              letterSpacing: '0.02em'
            }}
            title={t('brand.poweredBy', 'POWERED BY MEDTECH AI')}
            >
              <HeartPulse className="heartbeat-icon" size={16} style={{ color: '#7dd3fc' }} />
              {!isCollapsed && <span>MedTech AI</span>}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {!isCollapsed && (
                <span style={{
                  fontSize: '0.65rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#34d399',
                  fontWeight: '700'
                }}>
                  {t('brand.live', 'LIVE')}
                </span>
              )}

              {/* Fold Sidebar Toggle Button (Desktop) */}
              <button
                onClick={onToggleCollapse}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '5px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
                title={isCollapsed ? "Unfold Sidebar (Expand Menu)" : "Fold Sidebar (Maximize Dashboard)"}
              >
                {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              </button>

              {/* Mobile Close Button */}
              {isMobileOpen && (
                <button
                  onClick={onCloseMobile}
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '6px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: '5px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Close Menu"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Big Prominent Hospital Name */}
          {!isCollapsed && (
            <div>
              <h1 className="sidebar-brand-title" style={{ 
                fontFamily: 'var(--font-display)', 
                fontWeight: '800', 
                fontSize: '1.05rem', 
                lineHeight: '1.25',
                letterSpacing: '-0.02em',
                textTransform: 'uppercase',
                color: 'var(--text-primary)',
                textShadow: '0 2px 10px rgba(6, 182, 212, 0.15)'
              }}>
                {hospitalInfo?.hospital_name || t('brand.defaultHospital', 'CITY MULTI-SPECIALTY HOSPITAL')}
              </h1>
              <div className="sidebar-muted" style={{ 
                fontSize: '0.72rem', 
                color: 'var(--text-secondary)',
                marginTop: '3px',
                lineHeight: '1.3'
              }}>
                {hospitalInfo?.tagline || t('brand.defaultTagline', 'Better Care, Smarter Way')}
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div style={{ padding: isCollapsed ? '16px 8px' : '20px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' }}>
          {!isCollapsed && (
            <div className="sidebar-muted" style={{ 
              fontSize: '0.68rem', 
              fontWeight: '700', 
              textTransform: 'uppercase', 
              letterSpacing: '0.08em', 
              color: 'var(--text-muted)',
              padding: '0 12px 8px 12px' 
            }}>
              {getRoleSectionHeader()}
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                className={`sidebar-nav-btn ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.id);
                  onCloseMobile?.();
                }}
                title={item.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: isCollapsed ? 'center' : 'flex-start',
                  gap: '12px',
                  padding: isCollapsed ? '12px 0' : '11px 14px',
                  borderRadius: '11px',
                  fontSize: '0.875rem',
                  fontWeight: isActive ? '700' : '500',
                  color: isActive ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                  backgroundColor: isActive ? 'var(--accent-cyan-bg)' : 'transparent',
                  border: '1px solid',
                  borderColor: isActive ? 'var(--border-active)' : 'transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={isCollapsed ? 20 : 18} style={{ color: isActive ? 'var(--accent-cyan)' : 'var(--text-muted)' }} />
                {!isCollapsed && <span style={{ flex: 1 }}>{item.label}</span>}
                {!isCollapsed && item.badge && (
                  <span style={{
                    fontSize: '0.65rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'linear-gradient(135deg, #06b6d4, #8b5cf6)',
                    color: '#fff',
                    fontWeight: '700'
                  }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* User Profile Card in Sidebar Footer */}
        {user && (
          <div 
            className="sidebar-footer-card"
            style={{
              padding: isCollapsed ? '12px 0' : '12px 16px',
              borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: '10px'
            }}
            title={user.fullName || user.email}
          >
            <img
              src={userRole === 'doctor' ? '/images/doctor-avatar.jpg' : undefined}
              alt=""
              style={{
                display: userRole === 'doctor' ? 'block' : 'none',
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid rgba(255, 255, 255, 0.45)',
                flexShrink: 0
              }}
            />
            {userRole !== 'doctor' && (
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0
              }}>
                {userRole === 'admin' ? <Shield size={18} /> : <UserCheck size={18} />}
              </div>
            )}
            {!isCollapsed && (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sidebar-brand-title" style={{
                  fontSize: '0.85rem',
                  fontWeight: '700',
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {user.fullName || user.email}
                </div>
                <div style={{ marginTop: '2px' }}>
                  {getRoleBadge(userRole)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Healthcare Tagline Footer */}
        {!isCollapsed && (
          <div className="sidebar-footer-card" style={{
            padding: '14px 16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
            backgroundColor: 'rgba(255, 255, 255, 0.05)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#34d399',
                boxShadow: '0 0 8px #34d399'
              }} />
              <span style={{ fontSize: '0.76rem', fontWeight: '700', color: '#6ee7b7' }}>
                {t('brand.statusReady', 'Better Care, Smarter Way')}
              </span>
            </div>
            <div className="sidebar-muted" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              {t('brand.statusSubtext', '24x7 Clinical Network • Live OPD')}
            </div>
          </div>
        )}
      </aside>
      </>
    );
  }
