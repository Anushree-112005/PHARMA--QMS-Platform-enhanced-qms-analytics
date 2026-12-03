import React, { useState, useEffect } from 'react';
import { AppShell } from './components/shared/AppShell';
import { LoginView } from './features/auth/LoginView';
import { GlobalFilterProvider } from './context/GlobalFilterContext';

// Overview
import { ExecutiveQMSDashboardView } from './features/qms/ExecutiveQMSDashboardView';

// Data Sources
import { PDFDataIngestionView } from './features/data-sources/PDFDataIngestionView';
import { TrackWiseIntegrationView } from './features/data-sources/TrackWiseIntegrationView';
import { ImportedRecordsHistoryView } from './features/data-sources/ImportedRecordsHistoryView';

// Core QMS Analytics
import { DeviationsView } from './features/qms/DeviationsView';
import { InvestigationsAndOOSView } from './features/qms/InvestigationsAndOOSView';
import { RootCauseAnalysisView } from './features/qms/RootCauseAnalysisView';
import { CAPAManagementView } from './features/qms/CAPAManagementView';
import { ChangeControlView } from './features/qms/ChangeControlView';

// Advanced Analysis
import { VariantAnalysisView } from './features/variant-analysis/VariantAnalysisView';
import { BatchVariationAnalysisView } from './features/advanced-analysis/BatchVariationAnalysisView';
import { OOSOOTAnalyticalReviewView } from './features/advanced-analysis/OOSOOTAnalyticalReviewView';
import { AIInvestigationRCAEngineView } from './features/advanced-analysis/AIInvestigationRCAEngineView';

// Administration
import { UsersRolesPermissionsView } from './features/qms/master/UsersRolesPermissionsView';
import { SourceSystemConfigView } from './features/admin/SourceSystemConfigView';
import { FieldMappingConfigView } from './features/admin/FieldMappingConfigView';
import { AuditProvenanceView } from './features/admin/AuditProvenanceView';

// Supplementary Views
import { ApprovalsView } from './features/approvals/ApprovalsView';
import { KnowledgeCenterView } from './features/knowledge/KnowledgeCenterView';
import { QMSTrendingAnalyticsView } from './features/qms/QMSTrendingAnalyticsView';
import { SLAEffectivenessView } from './features/qms/SLAEffectivenessView';

import { api, UserInfo } from './lib/api';

export function App() {
  const [user, setUser] = useState<UserInfo | null>(() => {
    const savedToken = localStorage.getItem('pharma_token');
    const savedUser = localStorage.getItem('pharma_user');
    if (savedToken && savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [currentTab, setCurrentTab] = useState<string>('qms-dashboard');
  const [rcaPrefill, setRcaPrefill] = useState<any>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    const handleAuthExpired = () => {
      setUser(null);
    };
    window.addEventListener('pharma_auth_expired', handleAuthExpired);

    if (user) {
      api.getMe().catch(() => {
        api.logout();
        setUser(null);
      });
    }

    return () => window.removeEventListener('pharma_auth_expired', handleAuthExpired);
  }, []);

  const refreshPendingCount = () => {
    if (!user) return;
    api.getRecommendations()
      .then(recs => {
        const pending = recs.filter((r: any) => r.status === 'PENDING').length;
        setPendingCount(pending);
      })
      .catch(console.error);
  };

  useEffect(() => {
    if (user) {
      refreshPendingCount();
      const interval = setInterval(refreshPendingCount, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleLogout = () => {
    api.logout();
    setUser(null);
  };

  if (!user) {
    return <LoginView onLogin={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <GlobalFilterProvider>
      <AppShell
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        pendingApprovalsCount={pendingCount}
        user={user}
        onLogout={handleLogout}
      >
        {/* ========================================================
            QMS ANALYTICS (Overview)
            ======================================================== */}
        {currentTab === 'qms-dashboard' && (
          <ExecutiveQMSDashboardView onNavigateTab={setCurrentTab} />
        )}

        {/* ========================================================
            DATA SOURCES
            ======================================================== */}
        {currentTab === 'data-sources-pdf' && <PDFDataIngestionView />}
        {currentTab === 'data-sources-records' && (
          <ImportedRecordsHistoryView />
        )}
        {currentTab === 'data-sources-trackwise' && <TrackWiseIntegrationView />}

        {/* ========================================================
            CORE ANALYTICS (Pillars 1 - 4)
            ======================================================== */}
        {(currentTab === 'analytics-deviations' || currentTab === 'qms-deviations') && (
          <DeviationsView onNavigateTab={setCurrentTab} />
        )}
        {(currentTab === 'analytics-investigations' || currentTab === 'qms-investigations') && (
          <InvestigationsAndOOSView onNavigateTab={setCurrentTab} initialSubTab="investigations" />
        )}
        {currentTab === 'qms-rca' && <RootCauseAnalysisView onNavigateTab={setCurrentTab} />}
        {(currentTab === 'analytics-capas' || currentTab === 'qms-capas') && (
          <CAPAManagementView onNavigateTab={setCurrentTab} />
        )}
        {(currentTab === 'analytics-changes' || currentTab === 'qms-changes') && (
          <ChangeControlView onNavigateTab={setCurrentTab} />
        )}

        {/* ========================================================
            ADVANCED ANALYTICS
            ======================================================== */}
        {currentTab === 'advanced-variant-analysis' && (
          <VariantAnalysisView onNavigateTab={setCurrentTab} />
        )}
        {currentTab === 'advanced-batch-variation' && (
          <BatchVariationAnalysisView
            onNavigateToRCA={(prefill) => {
              setRcaPrefill(prefill);
              setCurrentTab('advanced-ai-rca');
            }}
          />
        )}
        {currentTab === 'advanced-oos-oot' && (
          <OOSOOTAnalyticalReviewView
            onNavigateToRCA={(prefill) => {
              setRcaPrefill(prefill);
              setCurrentTab('advanced-ai-rca');
            }}
          />
        )}
        {currentTab === 'advanced-ai-rca' && (
          <AIInvestigationRCAEngineView prefillIncident={rcaPrefill} />
        )}

        {/* ========================================================
            ADMINISTRATION
            ======================================================== */}
        {(currentTab === 'admin-users-roles' || currentTab === 'qms-users-roles') && <UsersRolesPermissionsView currentUser={user} onNavigateTab={setCurrentTab} />}
        {currentTab === 'admin-source-config' && <SourceSystemConfigView />}
        {currentTab === 'admin-field-mapping' && <FieldMappingConfigView />}
        {currentTab === 'admin-audit-provenance' && <AuditProvenanceView />}

        {/* Supplementary Views */}
        {currentTab === 'qms-trending' && <QMSTrendingAnalyticsView onNavigateTab={setCurrentTab} />}
        {currentTab === 'qms-sla' && <SLAEffectivenessView onNavigateTab={setCurrentTab} />}
        {currentTab === 'approvals' && <ApprovalsView onRefreshCount={refreshPendingCount} />}
        {currentTab === 'knowledge-center' && <KnowledgeCenterView />}
      </AppShell>
    </GlobalFilterProvider>
  );
}

export default App;
