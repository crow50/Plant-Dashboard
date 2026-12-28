import { useEffect } from 'react';
import { Link } from 'react-router-dom';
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
        {/* Temporary, for the Drive sync test on the phone (issue #83): a page of its own, so a plain link. */}
        <a href="/spike/drive/" className="inline-flex min-h-11 items-center text-sm text-garden-300 underline">
          Drive sign-in test (temporary)
        </a>
      </div>

      <BackupSection />

      <div className="card space-y-1 p-4">
        <h2 className="font-semibold text-white">For agents</h2>
        <p className="text-sm text-garden-200">The Plant Guides can be read by a program or an AI agent. Public and read-only: no Garden or personal data is involved.</p>
        <Link to="/for-agents" className="inline-flex min-h-11 items-center text-sm text-garden-300 underline">
          How to use them
        </Link>
      </div>

      <div className="card space-y-1 p-4">
        <h2 className="font-semibold text-white">Weather</h2>
        <p className="text-sm text-garden-200">
          Rain comes from{' '}
          <a href="https://open-meteo.com/" className="underline" target="_blank" rel="noopener noreferrer">
            Open-Meteo.com
          </a>
          , asked for by your Garden's location (rounded to about 1 km). Nothing else leaves the app.
        </p>
      </div>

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
