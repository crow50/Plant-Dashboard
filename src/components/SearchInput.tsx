// A search box with its own clear button. Chrome draws a tiny blue x in a search field, easy to miss and
// too small to tap (EJ, 2026-12-27), so that one is hidden (index.css) and this one is drawn instead:
// a 44 px target, the app's icon set and theme, and there only while the box has text.
import { X } from 'lucide-react';
import { useRef } from 'react';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function SearchInput({ id, value, onChange, placeholder }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input
        ref={input}
        id={id}
        type="search"
        className="input pr-12"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {value !== '' && (
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-garden-200 hover:text-white"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
        >
          <X size={20} aria-hidden />
        </button>
      )}
    </div>
  );
}
