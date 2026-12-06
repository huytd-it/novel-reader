import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { googleLoginUrl, sendMagicLink } from '@/lib/session';
import { ApiError } from '@/lib/http';
import { Turnstile } from '@/components/Turnstile';
import { Button } from '@/components/ui/Button';
import { GoogleIcon } from '@/components/ui/icons';

export default function Auth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';
  const { user } = useAuth();

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const needsCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // Đã đăng nhập → về trang đích.
  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, next, navigate]);

  const oauthError = params.get('error');

  async function onSendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (needsCaptcha && !captchaToken) {
      setErrorMsg('Vui lòng hoàn tất xác minh chống bot.');
      return;
    }
    setBusy(true);
    try {
      await sendMagicLink(email, next);
      setSent(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Không gửi được liên kết. Thử lại sau.');
    } finally {
      setBusy(false);
    }
  }

  function signInWithGoogle() {
    window.location.assign(googleLoginUrl(next));
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-sm">
        <Link
          to="/"
          className="mb-10 block text-center font-display text-xl font-medium tracking-[-0.02em] text-ink-strong"
        >
          Đọc Truyện
        </Link>

        <div className="rounded-xl border border-hairline bg-surface p-7">
          <h1 className="mb-1 font-display text-2xl font-medium tracking-[-0.02em] text-ink-strong">
            Đăng nhập
          </h1>
          <p className="mb-6 text-sm text-ink-muted">
            Để đồng bộ tiến độ đọc trên mọi thiết bị.
          </p>

          {sent ? (
            <div className="rounded-lg border border-hairline bg-canvas p-4 text-sm">
              <p className="font-medium text-ink-strong">
                Đã gửi liên kết đăng nhập
              </p>
              <p className="mt-1 text-ink-muted">
                Kiểm tra hộp thư <strong className="text-ink">{email}</strong> và
                bấm vào liên kết để vào đọc.
              </p>
            </div>
          ) : (
            <>
              <Button
                variant="hairline"
                className="w-full"
                onClick={signInWithGoogle}
              >
                <GoogleIcon />
                Tiếp tục với Google
              </Button>

              <div className="my-5 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                <span className="h-px flex-1 bg-hairline" />
                hoặc
                <span className="h-px flex-1 bg-hairline" />
              </div>

              <form onSubmit={onSendMagicLink} className="flex flex-col gap-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@cua-ban.com"
                  autoComplete="email"
                  className="rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink"
                />

                {needsCaptcha && (
                  <Turnstile
                    onVerify={setCaptchaToken}
                    onExpire={() => setCaptchaToken(null)}
                  />
                )}

                <Button
                  type="submit"
                  variant="solid"
                  disabled={busy}
                  className="w-full"
                >
                  {busy ? 'Đang gửi…' : 'Gửi liên kết đăng nhập'}
                </Button>
              </form>
            </>
          )}

          {errorMsg && <p className="mt-3 text-sm text-clay-red">{errorMsg}</p>}
          {!errorMsg && oauthError === 'email_unverified' && (
            <p className="mt-3 text-sm text-clay-red">
              Tài khoản Google chưa xác minh email. Hãy đăng nhập bằng liên kết qua email.
            </p>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-ink-muted">
          Bằng việc đăng nhập, bạn đồng ý với{' '}
          <Link
            to="/dieu-khoan"
            className="text-ink underline underline-offset-2"
          >
            điều khoản sử dụng
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
