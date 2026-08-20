import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPublishedBooks } from '@/lib/api';
import { fetchGenresWithCounts } from '@/lib/genres';

/**
 * Danh sách thể loại suy ra từ sách đã publish — chip lọc ở Library
 * (cùng queryKey ['books'] nên react-query gộp request với fetchPublishedBooks).
 */
export function useGenres() {
  const { data: books } = useQuery({
    queryKey: ['books'],
    queryFn: () => fetchPublishedBooks(),
  });

  const genres = useMemo(() => {
    const set = new Set<string>();
    books?.forEach((b) => b.genre?.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [books]);

  return { genres };
}

/** Thể loại chuẩn + số truyện từ bảng `genres` — dropdown nav + trang quản lý. */
export function useGenreCounts() {
  return useQuery({
    queryKey: ['genres-counts'],
    queryFn: fetchGenresWithCounts,
  });
}
