import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function Input({ label, error, hint, as: Tag = 'input', children, className = '', type, ...props }) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = Tag === 'input' && type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;

  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {isPassword ? (
        <div className="password-wrap">
          <Tag
            id={id}
            type={inputType}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            {...props}
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? `Hide ${label || 'password'}` : `Show ${label || 'password'}`}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
      ) : (
        <Tag id={id} {...(type !== undefined ? { type } : {})} aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} {...props}>{children}</Tag>
      )}
      {hint && !error && <p id={`${id}-hint`} className="hint">{hint}</p>}
      {error && <p id={`${id}-err`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}
