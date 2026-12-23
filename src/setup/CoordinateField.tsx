// One typed coordinate: the number, and the direction it is measured in.
interface Props<D extends string> {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent) => void;
  directions: readonly (readonly [D, string])[];
  direction: D;
  onDirection: (direction: D) => void;
}

export default function CoordinateField<D extends string>(props: Props<D>) {
  const { id, label, directions, direction, onDirection } = props;
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className="input min-w-0 flex-1"
          inputMode="decimal"
          placeholder={props.placeholder}
          value={props.value}
          onChange={event => props.onChange(event.target.value)}
          onKeyDown={props.onKeyDown}
        />
        <div role="radiogroup" aria-label={`${label} direction`} className="flex shrink-0 gap-1">
          {directions.map(([short, name]) => (
            <label key={short} className="relative">
              <input
                type="radio"
                name={`${id}-direction`}
                aria-label={name}
                className="peer sr-only"
                checked={direction === short}
                onChange={() => onDirection(short)}
              />
              <span className="flex h-full w-11 items-center justify-center rounded-lg border border-garden-600 bg-garden-700 text-garden-200 peer-checked:border-garden-400 peer-checked:bg-garden-500 peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-garden-300">
                {short}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
