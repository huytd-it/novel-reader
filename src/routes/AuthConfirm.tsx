import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { consumeMagicLink } from '@/lib/session';
import { ApiError } from '@/lib/http';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Trang mở từ email magic link. Xác nhận bằng POST (không phải GET) để bộ quét
 * link của hộp thư không dùng mất token trước người dùng.
 */
export default function AuthConfirm() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setError('Liên kết đăng nhập không hợp lệ.');
      return;
    }
    consumeMagicLink(token)
      .then(async ({ next }) => {
        await refresh();
        navigate(next || '/', { replace: true });
      })
      .catch((e) => {
        setError(e instanceof ApiError ? e.message : 'Không đăng nhập được. Thử lại sau.');
      });
  }, [token, navigate, refresh]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-sm rounded-xl border border-hairline bg-surface p-7 text-center">
        {error ? (
          <>
            <h1 className="mb-2 font-display text-2xl font-medium tracking-[-0.02em] text-ink-strong">
              Không đăng nhập được
            </h1>
            <p className="mb-6 text-sm text-ink-muted">{error}</p>
            <Link to="/dang-nhap">
              <Button variant="solid">Gửi liên kết mới</Button>
            </Link>
          </>
        ) : (
          <Spinner label="Đang đăng nhập…" />
        )}
      </div>
    </div>
  );
}
