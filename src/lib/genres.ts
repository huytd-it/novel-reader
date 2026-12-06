import { api } from './http';

export interface GenreCount {
  name: string;
  book_count: number;
}

/** Mọi thể loại chuẩn kèm số sách đã xuất bản — nav + trang quản lý. */
export async function fetchGenresWithCounts(): Promise<GenreCount[]> {
  const list = await api<GenreCount[]>('GET', '/api/genres');
  return list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export async function adminAddGenre(name: string): Promise<void> {
  await api('POST', '/api/admin/genres', { name });
}

/** Đổi tên = gộp đúng một nguồn vào tên mới. */
export async function adminRenameGenre(oldName: string, newName: string): Promise<void> {
  await api('POST', '/api/admin/genres/merge', { target: newName, sources: [oldName] });
}

export async function adminMergeGenres(target: string, sources: string[]): Promise<void> {
  await api('POST', '/api/admin/genres/merge', { target, sources });
}

export async function adminDeleteGenre(name: string): Promise<void> {
  await api('DELETE', `/api/admin/genres/${encodeURIComponent(name)}`);
}

export async function adminSetBookGenres(bookId: string, genres: string[]): Promise<void> {
  await api('PATCH', `/api/admin/books/${bookId}`, { genres });
}
