import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { NotificationProvider } from './components/shared/NotificationProvider'
import { toast, dialog } from './lib/notifications'
import './index.css'

// Global safety barrier: completely intercept and disable native browser alert, confirm, and prompt
if (typeof window !== 'undefined') {
  window.alert = (message?: any) => {
    toast.info(typeof message === 'object' ? JSON.stringify(message) : String(message ?? ''));
  };
  window.confirm = (message?: string) => {
    console.warn('[Blocked native window.confirm intercepted]:', message);
    dialog.confirm({
      title: 'Action Confirmation',
      message: message || 'Are you sure you want to proceed?',
      variant: 'warning'
    });
    return false;
  };
  window.prompt = (message?: string, _default?: string) => {
    console.warn('[Blocked native window.prompt intercepted]:', message);
    dialog.prompt({
      title: 'Input Required',
      message: message || 'Please enter a value:',
      defaultValue: _default || ''
    });
    return null;
  };
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NotificationProvider>
      <App />
    </NotificationProvider>
  </React.StrictMode>,
)
