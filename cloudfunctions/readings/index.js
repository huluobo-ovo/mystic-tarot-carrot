const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid) return { ok: false, error: 'auth failed' };

  const { action, readingId, question, cards, interpText } = event;

  // ── SAVE new reading ────────────────────────────
  if (action === 'save') {
    if (!question || !cards) return { ok: false, error: 'missing data' };
    const res = await db.collection('readings').add({
      data: {
        _openid: openid,
        question,
        cards,
        interpText: interpText || '',
        createdAt: Date.now()
      }
    });
    return { ok: true, data: { _id: res._id } };
  }

  // ── LIST user's readings ────────────────────────
  if (action === 'list') {
    const { data } = await db.collection('readings')
      .where({ _openid: openid })
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    return { ok: true, data };
  }

  // ── DELETE a reading ────────────────────────────
  if (action === 'delete') {
    if (!readingId) return { ok: false, error: 'missing id' };
    // Verify ownership: only delete if _openid matches
    await db.collection('readings').where({
      _id: readingId,
      _openid: openid
    }).remove();
    return { ok: true };
  }

  return { ok: false, error: 'unknown action' };
};
