// Import, always preview then confirm (issue #54).
import { format } from 'date-fns';
import { useRef, useState } from 'react';
import { useGardenStore, useRecords } from '../db/react';
import { STORE_NAMES, type StoreName } from '../db/records';
import { requestPersistence } from '../pwa/storage';
import DownloadCopy from './DownloadCopy';
import { parseBackup, type BackupHeader } from './file';
import type { ImportMode } from '../db/merge';
import {
  countRecords,
  defaultMode,
  importChoices,
  importedCount,
  sameChoices,
  type ImportChoices,
} from './import';
import { afterImport } from './reminder';
import { importResult, nowIso, updateBackupState } from './state';
import type { Snapshot } from '../db/migrations';

/** How the preview counts each store: one of them, then more. */
const LABELS: Record<StoreName, [string, string]> = {
  garden: ['Garden', 'Gardens'],
  area: ['Area', 'Areas'],
  plant: ['Plant', 'Plants'],
  customPlantGuide: ['Custom Plant Guide', 'Custom Plant Guides'],
  task: ['Task', 'Tasks'],
  logEntry: ['Log Entry', 'Log Entries'],
  supply: ['Supply', 'Supplies'],
  soilTest: ['Soil Test', 'Soil Tests'],
};

interface Pending {
  header: BackupHeader;
  snapshot: Snapshot;
  choices: ImportChoices;
}

export default function ImportBackup({ label = 'Import a backup' }: { label?: string }) {
  const store = useGardenStore();
  const hasGarden = useRecords('garden').length > 0;
  // Counts the picks, so that a slow read of an earlier file is dropped.
  const latestPick = useRef(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => setPending(null);

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Cleared so that picking the same file again is still a change.
    input.value = '';
    if (!file) return;
    const pick = ++latestPick.current;
    const overtaken = () => pick !== latestPick.current;
    reset();
    setProblem(null);
    importResult.set(null);
    try {
      const parsed = parseBackup(await file.text());
      if (overtaken()) return;
      if (!parsed.ok) return setProblem(parsed.message);
      const choices = await choicesFor(parsed.header);
      if (!overtaken()) preview(parsed.header, parsed.snapshot, choices);
    } catch (error) {
      console.error(error);
      if (!overtaken()) setProblem("Couldn't read that file. Nothing was changed.");
    }
  }

  const choicesFor = async (header: BackupHeader) =>
    importChoices(await store.readSnapshot(), header, nowIso());

  function preview(header: BackupHeader, snapshot: Snapshot, choices: ImportChoices) {
    setMode(defaultMode(choices));
    setPending({ header, snapshot, choices });
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setProblem(null);
    try {
      // The device may have changed, or the file aged, while the preview was open.
      const choices = await choicesFor(pending.header);
      if (!sameChoices(choices, pending.choices)) {
        preview(pending.header, pending.snapshot, choices);
        setProblem('What can be imported has changed since this preview. Check it and confirm again.');
        return;
      }
      const changes = await store.importSnapshot(pending.snapshot, mode);
      const { exportedAt } = pending.header;
      updateBackupState(state => afterImport(state, { exportedAt, mode, now: nowIso() }));
      // A restore is this device's first Garden, so ask as creating one does. Not awaited: some
      // browsers ask the owner, and the Garden is already saved.
      if (pending.choices.kind === 'restore') void requestPersistence();
      const count = importedCount(changes);
      importResult.set(`Imported ${count} ${count === 1 ? 'record' : 'records'}`);
      reset();
    } catch (error) {
      console.error(error);
      const quota = (error as Error).name === 'QuotaExceededError';
      setProblem(
        `Couldn't save, nothing changed.${quota ? ' Free up space on this device, or export first.' : ''}`,
      );
    } finally {
      setBusy(false);
    }
  }

  const choices = pending?.choices;
  const counts = pending ? countRecords(pending.snapshot) : null;
  const gardenName = pending?.snapshot.garden[0]?.name;
  // A restore onto an empty device overwrites nothing; every other import may.
  const overwrites = choices !== undefined && choices.kind !== 'restore';
  const replacing = overwrites && mode === 'replace';
  const confirmLabel = !overwrites ? 'Restore' : mode === 'merge' ? 'Merge' : 'Replace';

  return (
    <div className="space-y-3">
      {/* The browser's own file control is hidden but stays focusable; its label is the button. */}
      <div>
        <input
          id="import-backup"
          type="file"
          accept=".json,application/json"
          className="peer sr-only"
          disabled={busy}
          onChange={event => void choose(event.target)}
        />
        <label
          className="btn-secondary block w-full cursor-pointer text-center peer-focus-visible:ring-2 peer-focus-visible:ring-garden-300 peer-disabled:opacity-50"
          htmlFor="import-backup"
        >
          {label}
        </label>
      </div>

      {problem && (
        <p role="alert" className="text-sm text-red-300">
          {problem}
        </p>
      )}

      {pending && choices && counts && (
        <div
          // Below the button, which can be at the foot of the screen.
          ref={node => node?.scrollIntoView?.({ block: 'nearest' })}
          className="card-sm space-y-3 p-3"
          data-testid="import-preview"
        >
          <h3 className="font-semibold text-white">{gardenName}</h3>
          <p className="text-sm text-garden-200">
            Backed up {format(new Date(pending.header.exportedAt), 'PPP')}
          </p>
          <ul className="text-sm text-garden-200">
            {STORE_NAMES.filter(name => counts[name] > 0).map(name => (
              <li key={name}>
                {counts[name]} {LABELS[name][counts[name] === 1 ? 0 : 1]}
              </li>
            ))}
          </ul>

          {choices.kind === 'same-garden' && (
            <fieldset className="space-y-2 text-sm text-garden-100">
              <legend className="sr-only">How to import</legend>
              {choices.canMerge ? (
                <label className="flex gap-2">
                  <input type="radio" name="mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
                  <span>Merge: keep the newer version of each record, and delete nothing here</span>
                </label>
              ) : (
                <p className="text-garden-200">
                  This backup is over 90 days old, so it can only replace what is on this device.
                </p>
              )}
              <label className="flex gap-2">
                <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span>Replace this device's Garden with the file</span>
              </label>
            </fieldset>
          )}
          {choices.kind === 'different-garden' && (
            <p className="text-sm text-garden-100">
              {hasGarden
                ? 'This backup is of a different Garden. Importing it replaces the Garden on this device.'
                : 'This device holds data with no Garden. Importing this backup replaces it.'}
            </p>
          )}
          {replacing && (
            <p className="text-sm text-amber-200">
              Replace removes everything on this device that is not in the file.
            </p>
          )}
          {overwrites && <DownloadCopy>Download current data first</DownloadCopy>}

          <div className="flex gap-2">
            <button type="button" className={replacing ? 'btn-danger' : 'btn-primary'} disabled={busy} onClick={() => void confirm()}>
              {confirmLabel}
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={reset}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
