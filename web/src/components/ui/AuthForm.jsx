import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

function fieldError({ name, value, validity }, registering) {
  if (name === 'name') return value.trim().length < 2 ? 'Enter at least 2 characters.' : '';
  if (name === 'email') {
    if (!value.trim()) return 'Enter your email address.';
    if (validity.typeMismatch || (registering && !value.split('@')[1]?.includes('.'))) {
      return 'Enter a valid email address.';
    }
  }
  if (name === 'password') {
    if (!value) return 'Enter your password.';
    if (registering && value.length < 8) return 'Use at least 8 characters.';
  }
  return '';
}

export default function AuthForm({ registering, busy, message, onEdit, onSubmit, challenge }) {
  const [errors, setErrors] = useState({});
  const [passwordVisible, setPasswordVisible] = useState(false);

  function checkField({ currentTarget }) {
    const { name } = currentTarget;
    const error = fieldError(currentTarget, registering);
    setErrors((current) => ({ ...current, [name]: error }));
  }

  function editField(event) {
    onEdit();
    if (errors[event.currentTarget.name]) checkField(event);
  }

  function fieldProps(name, hint) {
    return {
      name,
      required: true,
      disabled: busy,
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `auth-${name}-error` : hint,
      onBlur: checkField,
      onChange: editField,
    };
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const names = registering ? ['name', 'email', 'password'] : ['email', 'password'];
    const invalid = Object.fromEntries(names.map((name) => [name, fieldError(form.elements.namedItem(name), registering)]));
    setErrors(invalid);
    const firstError = names.find((name) => invalid[name]);
    if (firstError) {
      form.elements.namedItem(firstError).focus();
      return;
    }

    const values = new FormData(form);
    onSubmit({
      name: values.get('name')?.trim(),
      email: values.get('email').trim(),
      password: values.get('password'),
      remember: registering || values.has('remember'),
      challengeToken: values.get('cf-turnstile-response') || undefined,
    });
  }

  return (
    <form className="auth-form" aria-labelledby="auth-heading" onSubmit={submit} noValidate>
      {message && (
        <div className={message.type === 'error' ? 'alert' : 'alert alert-success'}
          role={message.type === 'error' ? 'alert' : 'status'}>
          {message.message}
        </div>
      )}
      {registering && (
        <label>Full name
          <input {...fieldProps('name')} autoComplete="name" minLength={2} maxLength={200}/>
          {errors.name && <span className="auth-field-error" id="auth-name-error">{errors.name}</span>}
        </label>
      )}
      <label>Email address
        <input {...fieldProps('email')} type="email" inputMode="email" autoComplete="username"
          autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="name@example.com"/>
        {errors.email && <span className="auth-field-error" id="auth-email-error">{errors.email}</span>}
      </label>
      <div className="auth-password">
        <div className="auth-password-label">
          <label htmlFor="auth-password">Password</label>
          {registering && !errors.password && <span className="field-hint" id="password-help">Use at least 8 characters.</span>}
        </div>
        <div className="auth-password-input">
          <input {...fieldProps('password', registering ? 'password-help' : undefined)} id="auth-password"
            type={passwordVisible ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 8 : undefined} maxLength={1024}/>
          <button type="button" disabled={busy} aria-controls="auth-password"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            onClick={() => setPasswordVisible((visible) => !visible)}>
            {passwordVisible ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}
          </button>
        </div>
        {errors.password && <span className="auth-field-error" id="auth-password-error">{errors.password}</span>}
      </div>
      {!registering && (
        <label className="auth-remember">
          <input type="checkbox" name="remember" defaultChecked disabled={busy}/>
          Keep me signed in on this device
        </label>
      )}
      {challenge}
      <button className="button button-dark button-wide" type="submit" disabled={busy}>
        {busy ? (registering ? 'Creating account…' : 'Signing in…') : registering ? 'Create account' : 'Sign in'}
      </button>
    </form>
  );
}
