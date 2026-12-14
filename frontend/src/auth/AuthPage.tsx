import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { api, ApiError } from '../api';
import { setToken } from './session';

const email = z.email('Enter a valid email address.');
const loginSchema = z.object({
  username: z.string(),
  email,
  password: z.string().min(1, 'Enter your password.').max(128),
});
const registerSchema = loginSchema.extend({
  username: z.string().trim().min(3, 'Use at least 3 characters.').max(50),
  password: z.string().min(8, 'Use at least 8 characters.').max(128),
});

type Fields = z.infer<typeof loginSchema>;

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const signup = mode === 'register';
  const location = useLocation();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    resolver: zodResolver(signup ? registerSchema : loginSchema),
    defaultValues: { username: '', email: '', password: '' },
  });

  async function submit({ username, email, password }: Fields) {
    try {
      if (signup) {
        await api('/auth/register', {
          method: 'POST',
          auth: false,
          body: { username, email, password },
        });
        navigate('/login', { replace: true, state: { registered: true } });
        return;
      }

      const response = await api<{ token: string }>('/auth/login', {
        method: 'POST',
        auth: false,
        body: { email, password },
      });
      if (!response.token) throw new Error('The server did not return a session token.');
      setToken(response.token);
      navigate('/workflows', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'email_taken' || error.code === 'username_taken') {
          setError(
            error.code === 'email_taken' ? 'email' : 'username',
            { message: error.message },
            { shouldFocus: true },
          );
          return;
        }

        let fieldError = false;
        for (const detail of error.details) {
          const field = detail.path?.split(/[/.]/).at(-1);
          if (field === 'username' || field === 'email' || field === 'password') {
            setError(field, { message: detail.message }, { shouldFocus: !fieldError });
            fieldError = true;
          }
        }
        if (fieldError) return;
      }

      setError('root', {
        message: error instanceof Error ? error.message : 'Something went wrong.',
      });
    }
  }

  return (
    <section className="auth-page" aria-labelledby="auth-title">
      <div className="auth-card">
        <div className="auth-visual" aria-hidden="true" />
        <div className="auth-content">
          <h1 id="auth-title">{signup ? 'Create your account' : 'Log in to AREA'}</h1>
          {!signup && location.state?.registered && (
            <p className="status-message status-message--success" role="status">
              Account created. Log in to continue.
            </p>
          )}
          <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
            {signup && (
              <label>
                Username
                <input
                  autoComplete="username"
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? 'username-error' : undefined}
                  {...register('username')}
                />
                {errors.username && (
                  <span id="username-error" className="field-error" role="alert">
                    {errors.username.message}
                  </span>
                )}
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email', { setValueAs: (value: string) => value.trim() })}
              />
              {errors.email && (
                <span id="email-error" className="field-error" role="alert">
                  {errors.email.message}
                </span>
              )}
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'password-error' : signup ? 'password-hint' : undefined
                }
                {...register('password')}
              />
              {signup && !errors.password && (
                <small id="password-hint">Use at least 8 characters.</small>
              )}
              {errors.password && (
                <span id="password-error" className="field-error" role="alert">
                  {errors.password.message}
                </span>
              )}
            </label>
            {errors.root && (
              <p className="status-message status-message--error" role="alert">
                {errors.root.message}
              </p>
            )}
            <button type="submit" className="primary-button" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
            </button>
          </form>
          <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New to AREA?'}{' '}
            <Link to={signup ? '/login' : '/register'}>
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
