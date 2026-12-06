import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { api } from '../services/api';
import { useStore } from '../store/useStore';
import type { StudentProfile } from '../types';

export function ProfileView() {
  const student = useStore((state) => state.student);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [profileError, setProfileError] = useState('');
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    api.getProfile().then(
      (data) => { if (active) setProfile(data); },
      () => { if (active) setProfileError('Could not load your learning progress.'); },
    );
    return () => { active = false; };
  }, [student?.student_id]);

  if (!student) return null;

  async function signOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await api.signOut();
      window.location.reload();
    } catch {
      setSignOutError('Could not sign out. Please try again.');
      setSigningOut(false);
    }
  }

  const stats = profile && [
    ['Uploaded materials', profile.uploads],
    ['Completed topic quizzes', profile.quizzes_completed],
    ['Quiz accuracy', profile.quiz_accuracy === null ? 'No quizzes yet' : profile.quiz_accuracy + '%'],
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-800">Student Profile</h1>
        <button type="button" onClick={signOut} disabled={signingOut}
          className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
          <LogOut aria-hidden="true" className="w-4 h-4" /> {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
      {signOutError && <p role="alert" className="text-sm text-rose-700">{signOutError}</p>}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="rounded-3xl bg-white/90 border border-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <span aria-hidden="true" className="w-16 h-16 shrink-0 grid place-items-center rounded-full bg-gradient-to-tr from-cyan-600 to-indigo-600 text-white text-2xl font-bold">
              {student.name.charAt(0).toUpperCase()}
            </span>
            <h2 className="text-xl font-bold break-all">{student.name}</h2>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            {[
              ['User ID', student.user_id],
              ['Email address', student.email],
              ['Year of study', 'Year ' + student.academic_year],
              ['Joined', student.created_at.slice(0, 10)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500">{label}</dt>
                <dd className="font-medium break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-3xl bg-white/90 border border-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Learning progress</h2>
          {profileError ? <p role="alert" className="mt-4 text-sm text-rose-700">{profileError}</p>
            : stats ? <dl className="mt-4 divide-y divide-slate-100">
              {stats.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="font-bold text-teal-700">{value}</dd>
                </div>
              ))}
            </dl> : <p role="status" className="mt-4 text-sm text-slate-500">Loading your progress…</p>}
        </section>
      </div>
    </div>
  );
}
