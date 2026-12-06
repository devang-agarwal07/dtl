import { useState, type FormEvent } from 'react';
import { api, legacyProfileToken } from '../services/api';
import { useStore } from '../store/useStore';

const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500';

export function LoginView() {
  const openSession = useStore((state) => state.openSession);
  const [registering, setRegistering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const credentials = {
      user_id: String(fields.get('user_id')),
      email: String(fields.get('email')),
      password: String(fields.get('password')),
    };
    setIsSubmitting(true);
    setError('');
    try {
      const student = registering
        ? await api.register({ ...credentials, name: String(fields.get('name')), academic_year: Number(fields.get('academic_year')) },
            fields.has('import_profile'))
        : await api.signIn(credentials);
      openSession(student);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'TaskLens could not connect. Try again when the server is running.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#eef3f9] grid place-items-center px-4 py-8 text-slate-900">
      <section className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-xl p-6 sm:p-8">
        <p className="text-sm font-bold text-teal-700 mb-2">Mirrorify</p>
        <h1 className="text-2xl font-extrabold mb-5">{registering ? 'Create a student account' : 'Student sign-in'}</h1>
        <form key={String(registering)} onSubmit={submit} className="space-y-3.5">
          <fieldset disabled={isSubmitting} className="space-y-3.5">
            {registering && <label className="block text-sm font-semibold">Full name
              <input name="name" autoComplete="name" required maxLength={60} className={fieldClass} />
            </label>}
            <label className="block text-sm font-semibold">User ID
              <input name="user_id" autoComplete="username" required minLength={3} maxLength={40} className={fieldClass} />
            </label>
            <label className="block text-sm font-semibold">Email address
              <input name="email" type="email" autoComplete="email" required maxLength={254} className={fieldClass} />
            </label>
            <label className="block text-sm font-semibold">Password
              <input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'}
                required minLength={registering ? 8 : undefined} maxLength={128} className={fieldClass} />
            </label>
            {registering && <div>
              <label htmlFor="registration-year" className="block text-sm font-semibold">Year of study</label>
              <select id="registration-year" name="academic_year" defaultValue="" required className={fieldClass}>
                <option value="" disabled>Select your year</option>
                {Array.from({ length: 8 }, (_, index) => index + 1).map((year) => <option key={year} value={year}>Year {year}</option>)}
              </select>
            </div>}
            {registering && legacyProfileToken() && <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="import_profile" className="mt-1 accent-teal-600" />
              Keep the uploads and progress from this browser’s previous active profile
            </label>}
          </fieldset>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button type="submit" disabled={isSubmitting}
            className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold px-4 py-2.5">
            {isSubmitting ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <button type="button" disabled={isSubmitting} onClick={() => { setRegistering(!registering); setError(''); }}
          className="mt-4 text-sm font-semibold text-teal-700 underline underline-offset-4">
          {registering ? 'Back to sign-in' : 'Create a student account'}
        </button>
      </section>
    </main>
  );
}
