// 極簡 session:登入後把 lineUserId 放進一個「簽章過的」cookie。
// 簽章由 @fastify/cookie 的 secret 處理,前端無法偽造。
const COOKIE = 'uid';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 天

export function getUserId(req) {
  const raw = req.cookies?.[COOKIE];
  if (!raw) return null;
  const r = req.unsignCookie(raw);
  return r.valid ? r.value : null;
}

export function setUserCookie(reply, userId) {
  reply.setCookie(COOKIE, userId, {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function clearUserCookie(reply) {
  reply.clearCookie(COOKIE, { path: '/' });
}

// --- 後台管理者 session(獨立於客人的登入)---
const ADMIN_COOKIE = 'admin';

export function setAdminCookie(reply) {
  reply.setCookie(ADMIN_COOKIE, '1', {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function isAdmin(req) {
  const raw = req.cookies?.[ADMIN_COOKIE];
  if (!raw) return false;
  const r = req.unsignCookie(raw);
  return r.valid && r.value === '1';
}

export function clearAdminCookie(reply) {
  reply.clearCookie(ADMIN_COOKIE, { path: '/' });
}
