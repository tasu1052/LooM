import { useId, type InputHTMLAttributes } from 'react'
type InputFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }
export function InputField({ label, error, id, className = '', ...props }: InputFieldProps) {
  const generatedId = useId()
  const fieldId = id || generatedId
  return (
    <div className={'input-field ' + className}>
      <label htmlFor={fieldId}>{label}</label>
      <input
        {...props}
        id={fieldId}
        placeholder={props.placeholder ?? ' '}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? fieldId + '-error' : props['aria-describedby']}
      />
      {error && (
        <p className="field-error" id={fieldId + '-error'}>
          {error}
        </p>
      )}
    </div>
  )
}
