// A guide's toxicity, people first (issue #128). The words are in `toxicityText`, shared with the agent API.
import { toxicityParagraphs } from './toxicityText';
import type { GuideContent } from './schema';

export default function Toxicity({ toxicity, heading = true }: { toxicity: GuideContent['toxicity']; heading?: boolean }) {
  return (
    <section className="space-y-2 text-sm text-garden-200">
      {heading && <h2 className="text-lg font-semibold text-white">Toxicity</h2>}
      {toxicityParagraphs(toxicity).map(({ label, text }) => (
        <p key={`${label ?? ''}${text}`}>
          {label && (
            <>
              <strong>{label}:</strong>{' '}
            </>
          )}
          {text}
        </p>
      ))}
    </section>
  );
}
