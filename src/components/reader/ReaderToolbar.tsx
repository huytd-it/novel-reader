import { useNavigate } from 'react-router-dom';
import { IconButton } from '@/components/ui/IconButton';
import {
  ArrowLeft,
  BookmarkFilledIcon,
  BookmarkIcon,
  ListIcon,
  PencilIcon,
  SearchIcon,
  SettingsIcon,
} from '@/components/ui/icons';

interface ReaderToolbarProps {
  bookTitle: string;
  bookSlug: string;
  visible: boolean;
  onOpenSettings: () => void;
  onOpenToc: () => void;
  /** Chỉ hiện nút đánh dấu khi Reader truyền handler (user đã đăng nhập). */
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
  /** Chỉ admin mới thấy — bật/tắt sửa nội dung chương + tìm & thay thế toàn truyện. */
  isAdmin?: boolean;
  editMode?: boolean;
  onToggleEdit?: () => void;
  onOpenFindReplace?: () => void;
}

/**
 * Thanh công cụ trên — thuần trình bày. Trạng thái ẩn/hiện do Reader
 * quản lý qua `useReaderChrome` (đồng bộ với thanh điều hướng dưới).
 */
export function ReaderToolbar({
  bookTitle,
  bookSlug,
  visible,
  onOpenSettings,
  onOpenToc,
  bookmarked = false,
  onToggleBookmark,
  isAdmin = false,
  editMode = false,
  onToggleEdit,
  onOpenFindReplace,
}: ReaderToolbarProps) {
  const navigate = useNavigate();

  return (
    <div
      className={`fixed inset-x-0 top-0 z-30 border-b border-border bg-bg transition-transform duration-200 ${
        visible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-reader items-center gap-1 px-2">
        <IconButton
          label="Về trang truyện"
          onClick={() => navigate(`/truyen/${bookSlug}`)}
        >
          <ArrowLeft />
        </IconButton>
        <p className="flex-1 truncate px-2 font-sans text-sm text-muted">
          {bookTitle}
        </p>
        {isAdmin && editMode && onOpenFindReplace && (
          <IconButton label="Tìm & thay thế toàn truyện" onClick={onOpenFindReplace}>
            <SearchIcon />
          </IconButton>
        )}
        {isAdmin && onToggleEdit && (
          <IconButton
            label={editMode ? 'Tắt chế độ sửa' : 'Bật chế độ sửa'}
            onClick={onToggleEdit}
            className={editMode ? 'text-accent' : undefined}
          >
            <PencilIcon />
          </IconButton>
        )}
        {onToggleBookmark && (
          <IconButton
            label={bookmarked ? 'Bỏ đánh dấu chương' : 'Đánh dấu chương'}
            onClick={onToggleBookmark}
            className={bookmarked ? 'text-accent' : undefined}
          >
            {bookmarked ? <BookmarkFilledIcon /> : <BookmarkIcon />}
          </IconButton>
        )}
        <IconButton label="Mục lục" onClick={onOpenToc} className="xl:hidden">
          <ListIcon />
        </IconButton>
        <IconButton label="Cài đặt đọc" onClick={onOpenSettings}>
          <SettingsIcon />
        </IconButton>
      </div>
    </div>
  );
}
