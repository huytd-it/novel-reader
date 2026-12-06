// Chép bản build SPA (dist/) vào public/ của novel-platform để Laravel phục vụ.
// Xoá assets/ cũ trước để không tích tụ file hash của các lần build trước.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const dist = resolve('dist');
const target = resolve(process.env.NOVEL_PLATFORM_PUBLIC ?? '../novel-platform/public');

if (!existsSync(dist)) {
  console.error('Chưa có dist/. Chạy "vite build" trước.');
  process.exit(1);
}
if (!existsSync(target)) {
  console.error(`Không thấy thư mục ${target}. Đặt NOVEL_PLATFORM_PUBLIC nếu repo nằm chỗ khác.`);
  process.exit(1);
}

rmSync(resolve(target, 'assets'), { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
console.log(`Đã chép SPA vào ${target}`);
