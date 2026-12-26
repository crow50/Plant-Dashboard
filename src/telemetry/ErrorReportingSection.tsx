// The "Help fix bugs" card in Settings. Shown only in a build that can report.
import { errorReporting, reportingAvailable, setErrorReporting } from './errorReporting';

export default function ErrorReportingSection() {
  const on = errorReporting.useValue();
  if (!reportingAvailable) return null;

  return (
    <div className="card space-y-2 p-4">
      <h2 className="font-semibold text-white">Help fix bugs</h2>
      <label className="flex min-h-11 items-start gap-3 text-sm text-garden-100">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0"
          checked={on}
          onChange={event => void setErrorReporting(event.target.checked)}
        />
        <span>Send a report when the app crashes</span>
      </label>
      <p className="text-sm text-garden-200">
        Off unless you turn it on. A report says what kind of error it was and which line of the
        app's code it came from. It does not include your plants, notes, supplies, ZIP code or
        zone, the page you were on, or anything you typed. It is sent through this site and
        forwarded to the developer's own error tracker. Your device's address is not passed on.
      </p>
    </div>
  );
}
