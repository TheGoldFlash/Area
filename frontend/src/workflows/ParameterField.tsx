import type { Schema } from './builderModel';

type Props = {
  name: string;
  schema: Schema;
  displayName?: string;
  optionLabels?: Record<string, string>;
  help?: string;
  value: unknown;
  required: boolean;
  missing: boolean;
  onChange: (value: unknown) => void;
  draft?: { text: string; valid: boolean };
  onDraftChange: (text: string, valid: boolean) => void;
};

export default function ParameterField({
  name,
  schema,
  displayName,
  optionLabels,
  help,
  value,
  required,
  missing,
  onChange,
  draft,
  onDraftChange,
}: Props) {
  const type = Array.isArray(schema.type) ? undefined : schema.type;
  const isJson = type === 'object' || type === 'array';
  const label = displayName ?? schema.title ?? name;
  const inputId = `param-${name}`;

  const error =
    draft?.valid === false
      ? type === 'array'
        ? 'Enter a JSON array.'
        : 'Enter a JSON object.'
      : '';

  const fieldMessage = error || (missing ? 'Required before saving.' : '');
  const inputAccessibility = {
    'aria-required': required,
    'aria-invalid': Boolean(fieldMessage),
    'aria-describedby': fieldMessage ? `${inputId}-error` : undefined,
  };

  function editJson(text: string) {
    try {
      const parsed = text.trim() ? JSON.parse(text) : undefined;
      if (
        parsed !== undefined &&
        (type === 'array'
          ? !Array.isArray(parsed)
          : !parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      ) {
        throw new Error();
      }
      onChange(parsed);
      onDraftChange(text, true);
    } catch {
      onDraftChange(text, false);
    }
  }

  return (
    <div className="parameter">
      <label htmlFor={inputId}>
        {label}
        {required && ' *'}
      </label>
      {schema.enum ? (
        <select
          id={inputId}
          {...inputAccessibility}
          value={value === undefined ? '' : JSON.stringify(value)}
          onChange={(event) =>
            onChange(event.target.value ? JSON.parse(event.target.value) : undefined)
          }
        >
          <option value="">Select…</option>
          {schema.enum.map((option) => (
            <option key={JSON.stringify(option)} value={JSON.stringify(option)}>
              {optionLabels?.[String(option)] ?? String(option)}
            </option>
          ))}
        </select>
      ) : type === 'boolean' ? (
        <select
          id={inputId}
          {...inputAccessibility}
          value={value === undefined ? '' : String(value)}
          onChange={(event) =>
            onChange(event.target.value === '' ? undefined : event.target.value === 'true')
          }
        >
          <option value="">Select…</option>
          <option value="true">True</option>
          <option value="false">False</option>
        </select>
      ) : isJson ? (
        <textarea
          id={inputId}
          {...inputAccessibility}
          value={draft?.text ?? (value === undefined ? '' : JSON.stringify(value, null, 2))}
          onChange={(event) => editJson(event.target.value)}
        />
      ) : (
        <input
          id={inputId}
          {...inputAccessibility}
          type={type === 'number' || type === 'integer' ? 'number' : 'text'}
          step={type === 'integer' ? '1' : 'any'}
          value={value === undefined ? '' : String(value)}
          onChange={(event) => {
            const input = event.currentTarget;
            if (input.type === 'number') {
              onChange(Number.isNaN(input.valueAsNumber) ? undefined : input.valueAsNumber);
              return;
            }
            onChange(input.value === '' ? undefined : input.value);
          }}
        />
      )}
      {(help ?? schema.description) && <small>{help ?? schema.description}</small>}
      {fieldMessage && (
        <span id={`${inputId}-error`} className={error ? 'field-error' : 'field-required'}>
          {fieldMessage}
        </span>
      )}
    </div>
  );
}
