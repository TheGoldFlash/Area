import { useRef, useState } from 'react';
import type { Schema } from './builderModel';
import { acceptsJsonInsertion } from './publishedData';
import type { DataReference } from './publishedData';

type Props = {
  name: string;
  schema: Schema;
  references: DataReference[];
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
  references,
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
  const stringEnum = schema.enum?.every((option) => typeof option === 'string');
  const [expression, setExpression] = useState(() =>
    Boolean(stringEnum && typeof value === 'string' && value.includes('{{')),
  );
  const [pickerHint, setPickerHint] = useState('');
  const textInput = useRef<HTMLInputElement | null>(null);
  const jsonInput = useRef<HTMLTextAreaElement | null>(null);
  const canInsert =
    isJson ||
    (type !== 'number' && type !== 'integer' && type !== 'boolean' && (!schema.enum || stringEnum));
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

  function insertData(token: string) {
    if (!token) return;
    const input = isJson ? jsonInput.current : textInput.current;
    const text = input?.value ?? '';
    const from = input?.selectionStart ?? text.length;
    const to = input?.selectionEnd ?? from;

    if (isJson && !acceptsJsonInsertion(text, from, to)) {
      setPickerHint('Place the cursor inside a JSON string value, then insert data.');
      input?.focus();
      return;
    }

    setPickerHint('');
    const next = text.slice(0, from) + token + text.slice(to);
    if (isJson) {
      editJson(next);
    } else {
      if (schema.enum) setExpression(true);
      onChange(next);
    }
    requestAnimationFrame(() => {
      const field = isJson ? jsonInput.current : textInput.current;
      field?.focus();
      field?.setSelectionRange(from + token.length, from + token.length);
    });
  }

  return (
    <div className="parameter">
      <label htmlFor={inputId}>
        {label}
        {required && ' *'}
      </label>
      {schema.enum && !expression ? (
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
          ref={jsonInput}
          id={inputId}
          {...inputAccessibility}
          value={draft?.text ?? (value === undefined ? '' : JSON.stringify(value, null, 2))}
          onChange={(event) => editJson(event.target.value)}
        />
      ) : (
        <input
          ref={textInput}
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
      {((canInsert && references.length > 0) || expression) && (
        <div className="parameter-data">
          {canInsert && references.length > 0 && (
            <select
              aria-label={`Insert data into ${label}`}
              value=""
              onChange={(event) => insertData(event.target.value)}
            >
              <option value="">Insert data…</option>
              {references.map((reference) => (
                <option key={reference.token} value={reference.token}>
                  {reference.label}
                </option>
              ))}
            </select>
          )}
          {expression && stringEnum && (
            <button
              type="button"
              className="builder-button"
              onClick={() => {
                setExpression(false);
                onChange(undefined);
              }}
            >
              Use fixed value
            </button>
          )}
          {pickerHint && <small role="status">{pickerHint}</small>}
        </div>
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
