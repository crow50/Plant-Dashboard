import { useEffect } from 'react';
import BackupSection from '../backup/BackupSection';
import OldDataDownload from '../components/OldDataDownload';
import { install, installPrompt } from '../pwa/install';
import { checkPersistence, storageProtected } from '../pwa/storage';
import ErrorReportingSection from '../telemetry/ErrorReportingSection';

export default function SettingsTab() {
  const canInstall = installPrompt.useValue() !== null;
  const isProtected = storageProtected.useValue();
  const installed = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => void checkPersistence(), []);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-white">Settings</h1>

      <div className="card space-y-2 p-4">
        <h2 className="font-semibold text-white">App</h2>
        {canInstall ? (
          <button type="button" className="btn-primary" onClick={() => void install()}>
            Install
          </button>
        ) : (
          <p className="text-sm text-garden-200">
            {installed
              ? 'Installed.'
              : "To install, open this page in Chrome and use its menu's Install app."}
          </p>
        )}
        <p className="text-sm text-garden-300">Version {__APP_VERSION__}</p>
      </div>

      <BackupSection />

      {isProtected !== null && (
        <div className="card space-y-1 p-4">
          <h2 className="font-semibold text-white">
            Storage: {isProtected ? 'protected' : 'not protected'}
          </h2>
          {!isProtected && (
            <p className="text-sm text-garden-200">
              This device can clear app data. Export a backup to keep your Garden safe.
            </p>
          )}
        </div>
      )}

      <ErrorReportingSection />

      <OldDataDownload />
    </section>
  );
}
