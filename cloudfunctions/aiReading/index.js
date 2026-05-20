const cloud = require('wx-server-sdk');
const https = require('https');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const SUIT_ELEMENT = {
  "大阿尔卡纳": "灵", "权杖": "火", "圣杯": "水", "宝剑": "风", "星币": "土"
};

function httpsPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const u = new URL(url);
    const opts = {
      hostname: u.hostname,
      port: 443,
      path: u.pathname,
      method: 'POST',
      headers: { ...headers, 'Content-Length': Buffer.byteLength(data) }
    };
    const req = https.request(opts, (res) => {
      let chunks = '';
      res.on('data', (c) => { chunks += c; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(chunks));
        } catch (e) {
          reject(new Error('Parse error: ' + chunks.slice(0, 200)));
        }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

exports.main = async (event) => {
  const { question, cards } = event;
  if (!question || !cards || !DEEPSEEK_API_KEY) return '';

  const cardLines = cards.map(c => {
    const ori = c.reversed ? '逆位' : '正位';
    const elem = SUIT_ELEMENT[c.suit] || '灵';
    const meaning = c.reversed ? (c.rev_text || c.reversed) : c.upright;
    const kw = c.reversed ? c.key_r : c.key_u;
    return `- ${c.position}：${c.name}（${c.suit} · ${ori} · ${elem}元素）\n  牌意：${meaning}\n  关键词：${kw}`;
  }).join('\n');

  const prompt = (
    '你是一位精通塔罗牌的智慧占卜师，拥有深厚的荣格心理学与神秘学背景。' +
    '请为提问者提供深刻、个性化的三张牌综合解读。\n\n' +
    `提问者的问题：${question}\n\n` +
    `三张牌（按时间顺序）：\n${cardLines}\n\n` +
    '请提供约300字的连贯叙事解读，要求：\n' +
    '1. 以故事化方式编织三张牌的整体叙事，而非逐一解释\n' +
    '2. 结合元素关系揭示牌与牌之间的内在互动\n' +
    '3. 针对提问者的具体问题给出有针对性的洞见\n' +
    '4. 语言优美但不失实用，结尾给出一句有力的行动提示\n\n' +
    '请直接开始解读，不需要任何前缀说明。'
  );

  try {
    const resp = await httpsPost(
      'https://api.deepseek.com/v1/chat/completions',
      {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
      },
      {
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 700,
        temperature: 0.85
      }
    );
    return (resp.choices && resp.choices[0] && resp.choices[0].message.content || '').trim();
  } catch (e) {
    console.error('AI reading failed:', e.message || e);
    return '';
  }
};
