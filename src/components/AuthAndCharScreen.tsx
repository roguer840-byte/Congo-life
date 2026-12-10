import { useState } from 'react';
import type { CharacterCustomization, LanguageMeta } from '../shared/types';
import CharacterPreview3D from './CharacterPreview3D';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthAndCharScreenProps {
  mode: 'auth' | 'customize';
  t: (key: string, vars?: Record<string, string | number>) => string;
  languages: LanguageMeta[];
  currentLang: string;
  onSelectLanguage: (code: string) => void;
  onLogin: (identifier: string, password: string) => Promise<string | null>;
  onRegister: (username: string, email: string, password: string) => Promise<string | null>;
  onGoogleLogin?: () => Promise<string | null>;
  onRequestResetCode?: (
    identifier: string,
  ) => Promise<{ ok: boolean; emailSent?: boolean; message?: string; error?: string }>;
  onResetPassword?: (
    identifier: string,
    resetCode: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  recoveryKey?: string | null;
  defaultIdentifier?: string;
  defaultTab?: 'login' | 'register';
  initialChar?: CharacterCustomization;
  onSaveCharacter: (char: CharacterCustomization) => Promise<void>;
  onOpenCongoGist?: () => void;
}

const SKIN_TONES = ['#4a2c1c', '#5c3824', '#7c4b32', '#9c6644', '#b87d56', '#d4a373'];
const HAIR_COLORS = ['#18181b', '#27272a', '#451a03', '#78350f', '#cbd5e1'];
const HAIR_STYLES: CharacterCustomization['hairStyle'][] = [
  'short_fade',
  'braids',
  'afro',
  'locs',
  'waves',
  'bun',
];
const FACE_STYLES: CharacterCustomization['faceStyle'][] = [
  'classic',
  'warm',
  'sharp',
  'bearded',
];

export default function AuthAndCharScreen({
  mode,
  t,
  languages,
  currentLang,
  onSelectLanguage,
  onLogin,
  onRegister,
  onGoogleLogin,
  onRequestResetCode,
  onResetPassword,
  recoveryKey,
  defaultIdentifier = '',
  defaultTab,
  initialChar,
  onSaveCharacter,
  onOpenCongoGist,
}: AuthAndCharScreenProps) {
  const [tab, setTab] = useState<'register' | 'login' | 'forgot'>(() =>
    defaultTab ? defaultTab : defaultIdentifier ? 'login' : 'register',
  );
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetInfo, setResetInfo] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [char, setChar] = useState<CharacterCustomization>(
    initialChar || {
      name: '',
      gender: 'masculine',
      skinTone: '#7c4b32',
      hairStyle: 'short_fade',
      hairColor: '#18181b',
      faceStyle: 'classic',
      outfit: 'basic_tee',
      shoes: 'basic_sandals',
      accessory: 'none',
    },
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetInfo(null);
    setBusy(true);
    if (tab === 'forgot') {
      if (newPassword !== confirmNewPassword) {
        setBusy(false);
        setError(t('settings.password_mismatch'));
        return;
      }
      if (!onResetPassword) {
        setBusy(false);
        setError('Password reset unavailable.');
        return;
      }
      const res = await onResetPassword(identifier, resetCode, newPassword);
      setBusy(false);
      if (!res.ok) setError(res.error || 'Could not reset password.');
      return;
    }
    const err =
      tab === 'register'
        ? await onRegister(username, email, password)
        : await onLogin(identifier, password);
    setBusy(false);
    if (err) setError(err);
  };

  const handleSendResetCode = async () => {
    setError(null);
    setResetInfo(null);
    if (!identifier.trim()) {
      setError('Enter your email address or username first.');
      return;
    }
    if (!onRequestResetCode) return;
    setBusy(true);
    const res = await onRequestResetCode(identifier);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not request reset code.');
      return;
    }
    setResetInfo(res.message || 'Check your email or use your Personal Recovery Key.');
  };

  if (mode === 'customize') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75 overflow-y-auto">
        <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{t('char.title')}</h1>
            <p className="text-sm text-slate-300 mt-1">{t('char.subtitle')}</p>
          </div>

          {recoveryKey && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-300">
                  {t('menu.recovery_banner_title')}
                </div>
                <p className="text-xs text-slate-300">{t('menu.recovery_banner_desc')}</p>
                <div className="font-mono-num text-sm font-bold text-white tracking-wider pt-0.5">
                  {recoveryKey}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(recoveryKey).catch(() => {});
                  setCopiedRecovery(true);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold min-h-[40px]"
              >
                {copiedRecovery ? t('menu.recovery_copied') : t('menu.recovery_copy')}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 space-y-2">
              <CharacterPreview3D character={char} />
              <div className="text-center text-xs text-slate-400">
                {char.name || t('char.name')} · {t(`char.gender.${char.gender}`)}
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                {t('char.name')}
                <input
                  type="text"
                  value={char.name}
                  maxLength={24}
                  onChange={(e) => setChar({ ...char, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                />
              </label>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('char.gender')}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['masculine', 'feminine', 'neutral'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setChar({ ...char, gender: g })}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                        char.gender === g
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {t(`char.gender.${g}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('char.skin_tone')}
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setChar({ ...char, skinTone: tone })}
                      aria-label={tone}
                      className={`w-9 h-9 rounded-full border-2 transition-transform ${
                        char.skinTone === tone
                          ? 'border-amber-400 scale-110'
                          : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: tone }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('char.hair_style')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs}
                      type="button"
                      onClick={() => setChar({ ...char, hairStyle: hs })}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium border text-left transition-colors ${
                        char.hairStyle === hs
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {t(`char.hair.${hs}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('char.hair_color')}
                </span>
                <div className="flex items-center gap-2">
                  {HAIR_COLORS.map((hc) => (
                    <button
                      key={hc}
                      type="button"
                      onClick={() => setChar({ ...char, hairColor: hc })}
                      aria-label={hc}
                      className={`w-8 h-8 rounded-full border-2 ${
                        char.hairColor === hc ? 'border-amber-400 scale-110' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: hc }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('char.face_style')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {FACE_STYLES.map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => setChar({ ...char, faceStyle: fs })}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                        char.faceStyle === fs
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {t(`char.face.${fs}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-800">
            <span className="text-xs text-slate-400">{t('menu.starter_promise')}</span>
            <button
              type="button"
              onClick={() => onSaveCharacter(char)}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors"
            >
              {t('char.save_enter')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75 overflow-y-auto">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-slate-900/95 border border-slate-700/80 rounded-2xl p-6 shadow-2xl">
        {/* Left Hero Brand & Language Selector */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                {t('app.title')}
              </span>
              <div className="flex items-center gap-2">
                <PWAInstallButton compact />
                <select
                  value={currentLang}
                  onChange={(e) => onSelectLanguage(e.target.value)}
                  aria-label={t('menu.language')}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.flag} {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-sm text-amber-300 font-medium">{t('app.subtitle')}</p>
            <h2 className="font-display text-xl font-semibold text-white pt-2" style={{ textWrap: 'balance' }}>
              {t('menu.welcome')}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{t('menu.tagline')}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800 text-xs text-slate-300">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
              <div className="font-mono-num text-base font-bold text-amber-400">200,000 CDF</div>
              <div className="text-slate-400 mt-0.5">🇨🇩 {t('hud.balance')}</div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
              <div className="font-mono-num text-base font-bold text-sky-400">6</div>
              <div className="text-slate-400 mt-0.5">🏙️ {t('hud.city')}</div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
              <div className="font-mono-num text-base font-bold text-emerald-400">14 + 10</div>
              <div className="text-slate-400 mt-0.5">💼 {t('nav.jobs')} · {t('nav.businesses')}</div>
            </div>
          </div>

          {onOpenCongoGist && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-400">{t('gist.subtitle')}</span>
              <button
                type="button"
                onClick={onOpenCongoGist}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-amber-500/60 text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                🗣️ {t('gist.browse_guest')}
              </button>
            </div>
          )}
        </div>

        {/* Right Auth Form */}
        <div className="lg:col-span-5 bg-slate-950/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                  setResetInfo(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  tab === 'register'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('menu.register')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                  setResetInfo(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  tab === 'login' || tab === 'forgot'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('menu.login')}
              </button>
            </div>

            {tab === 'forgot' ? (
              <form onSubmit={handleAuthSubmit} className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-white">{t('menu.forgot_title')}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {t('menu.forgot_desc')}
                  </p>
                </div>

                <label className="block text-xs text-slate-300">
                  {t('menu.username')} / {t('menu.email')}
                  <input
                    type="text"
                    name="email"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSendResetCode}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 disabled:opacity-50"
                >
                  {t('menu.forgot_send_code')}
                </button>

                {resetInfo && (
                  <div className="p-2.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-xs text-sky-200 leading-snug">
                    ℹ️ {resetInfo}
                  </div>
                )}

                <label className="block text-xs text-slate-300">
                  {t('menu.forgot_code_label')}
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder={t('menu.forgot_code_placeholder')}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm font-mono-num focus:outline-none focus:border-amber-400"
                  />
                </label>

                <label className="block text-xs text-slate-300">
                  {t('menu.forgot_new_pw')}
                  <input
                    type="password"
                    name="newPassword"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                </label>

                <label className="block text-xs text-slate-300">
                  {t('menu.forgot_confirm_pw')}
                  <input
                    type="password"
                    name="confirmNewPassword"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                </label>

                {error && (
                  <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
                    ⚠️ {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition-colors"
                >
                  {busy ? t('common.loading') : t('menu.forgot_submit')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                    setResetInfo(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  ← {t('menu.forgot_back')}
                </button>
              </form>
            ) : (
              <>
                {onGoogleLogin && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setError(null);
                        setResetInfo(null);
                        setBusy(true);
                        const err = await onGoogleLogin();
                        setBusy(false);
                        if (err) setError(err);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/50 text-sky-100 font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 min-h-[44px]"
                    >
                      <span>🌐</span>
                      <span>{t('menu.google_btn')}</span>
                    </button>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 uppercase tracking-wider">
                      <span className="flex-1 h-px bg-slate-800" />
                      <span>{t('menu.or_divider')}</span>
                      <span className="flex-1 h-px bg-slate-800" />
                    </div>
                  </div>
                )}
                <form onSubmit={handleAuthSubmit} className="space-y-3">
                {tab === 'register' ? (
                  <>
                    <label className="block text-xs text-slate-300">
                      {t('menu.username')}
                      <input
                        type="text"
                        name="username"
                        autoComplete="username"
                        required
                        minLength={3}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Kofi_Kin"
                        className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                      />
                    </label>
                    <label className="block text-xs text-slate-300">
                      {t('menu.email')}
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="citizen@congolife.cd"
                        className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                      />
                    </label>
                  </>
                ) : (
                  <label className="block text-xs text-slate-300">
                    {t('menu.email')} / {t('menu.username')}
                    <input
                      type="text"
                      name="email"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="citizen@congolife.cd"
                      className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                    />
                  </label>
                )}

                <label className="block text-xs text-slate-300">
                  {t('menu.password')}
                  <input
                    type="password"
                    name="password"
                    autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                </label>

                {tab === 'login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot');
                        setError(null);
                        setResetInfo(null);
                      }}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-300"
                    >
                      {t('menu.forgot_link')}
                    </button>
                  </div>
                )}

                {error && (
                  <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
                    ⚠️ {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition-colors"
                >
                  {busy
                    ? t('common.loading')
                    : tab === 'register'
                      ? t('menu.register_btn')
                      : t('menu.login_btn')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTab(tab === 'register' ? 'login' : 'register');
                    setError(null);
                    setResetInfo(null);
                  }}
                  className="w-full py-1.5 text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors"
                >
                  {tab === 'register'
                    ? `🔑 ${t('menu.login_btn')} →`
                    : `✨ ${t('menu.register')} →`}
                </button>
              </form>
              </>
            )}
          </div>

          <p className="text-[11px] text-slate-400 mt-4 leading-snug">{t('menu.starter_promise')}</p>
        </div>
      </div>
    </div>
  );
}
