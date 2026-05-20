const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid) return { ok: false, error: 'auth failed' };

  const { action, nickName, avatarUrl } = event;

  // ── LOGIN (or get profile) ──────────────────────
  if (action === 'login') {
    const res = await db.collection('users').where({ _openid: openid }).get();
    if (res.data.length === 0) {
      await db.collection('users').add({
        data: {
          _openid: openid,
          nickName: '',
          avatarUrl: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      });
      return { ok: true, data: { nickName: '', avatarUrl: '' } };
    }
    const user = res.data[0];
    return { ok: true, data: { nickName: user.nickName || '', avatarUrl: user.avatarUrl || '' } };
  }

  // ── UPDATE profile ──────────────────────────────
  if (action === 'update') {
    const update = { updatedAt: Date.now() };
    if (nickName !== undefined) update.nickName = nickName;
    if (avatarUrl !== undefined) update.avatarUrl = avatarUrl;
    await db.collection('users').where({ _openid: openid }).update({ data: update });
    return { ok: true };
  }

  return { ok: false, error: 'unknown action' };
};
