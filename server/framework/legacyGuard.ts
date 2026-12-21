/**
 * Phân quyền cho các API cũ (/api/* ngoài /api/fw). Chúng không tách dữ liệu theo công ty,
 * nên thuộc một công ty thôi là chưa đủ:
 * - Gmail chung của server và Campaign Agent bản cũ: chỉ Admin hệ thống.
 * - Chat đội: mỗi công ty một phòng `team:<tenantId>`, chỉ thành viên công ty đó vào được.
 * `path` là đường dẫn sau tiền tố /api. Trả về lý do từ chối, hoặc null nếu cho qua.
 */
const ADMIN_ONLY = ['/integrations/gmail', '/auth/google', '/campaign-agent'];

export const legacyDenial = (path: string, user: { isAdmin: boolean; tenantIds: string[] }): string | null => {
  if (!user.isAdmin && user.tenantIds.length === 0) return 'Tài khoản chưa thuộc công ty nào.';
  if (user.isAdmin) return null;
  // Express không phân biệt hoa thường, nên so khớp cũng vậy.
  const p = path.toLowerCase();
  if (ADMIN_ONLY.some((prefix) => p === prefix || p.startsWith(`${prefix}/`))) return 'Chỉ Admin hệ thống mới dùng được chức năng này.';
  if (p === '/booking-rooms' || p.startsWith('/booking-rooms/')) {
    let room = '';
    try {
      room = decodeURIComponent(path.split('/')[2] ?? '');
    } catch {
      room = '';
    }
    if (!user.tenantIds.some((id) => room === `team:${id}`)) return 'Bạn không thuộc phòng chat này.';
  }
  return null;
};
