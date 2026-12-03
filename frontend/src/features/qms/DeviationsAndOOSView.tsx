import React from 'react';
import { InvestigationsAndOOSView } from './InvestigationsAndOOSView';
import { DeviationsView } from './DeviationsView';

export { InvestigationsAndOOSView, DeviationsView };

/**
 * Backward-compatible wrapper component.
 * If initialSubTab === 'deviations', renders DeviationsView.
 * Otherwise, renders InvestigationsAndOOSView with lab-tests or investigations subtab.
 */
export const DeviationsAndOOSView: React.FC<{
  onNavigateTab?: (tab: string) => void;
  initialSubTab?: 'deviations' | 'investigations' | 'lab-tests';
}> = ({ onNavigateTab, initialSubTab = 'lab-tests' }) => {
  if (initialSubTab === 'deviations') {
    return <DeviationsView onNavigateTab={onNavigateTab} />;
  }
  return (
    <InvestigationsAndOOSView
      onNavigateTab={onNavigateTab}
      initialSubTab={initialSubTab === 'investigations' ? 'investigations' : 'lab-tests'}
    />
  );
};

export default DeviationsAndOOSView;
