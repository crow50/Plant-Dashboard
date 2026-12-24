import { hintText, type Suggestion } from './suggest';

export default function FeedHint({ suggestion }: { suggestion: Suggestion | null }) {
  if (!suggestion) return null;
  return (
    <span className="mt-1 block text-xs text-garden-200">
      {hintText(suggestion)}
      {suggestion.reason && ` ${suggestion.reason}.`}
      {suggestion.clamped && " Held at this guide's maximum rate."}
      {!suggestion.reviewed && ' This guide\'s feeding section has not been reviewed, so no amount is suggested.'} Check your product
      label.
    </span>
  );
}
