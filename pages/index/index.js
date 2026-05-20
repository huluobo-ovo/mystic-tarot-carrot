const {
  TarotEngine,
  POSITIONS,
  cardKeywords,
  cardOrientation,
  generateSingleInterpretation,
  generateOverall
} = require('../../utils/engine');

const engine = new TarotEngine();

Page({
  data: {
    screen: 'welcome',       // 'welcome' | 'reading'
    question: '',
    displayQuestion: '',
    cards: [],
    positions: POSITIONS,
    revealedFlags: [false, false, false],
    cardRevealing: -1,       // index of card currently animating
    interpText: '',
    interpBuffer: [],        // buffered interpretation parts
    aiLoading: false,
    // Daily card
    dailyDrawn: false,
    dailyCard: null,
    dailyMessage: '',
    dailyDateStr: ''
  },

  onLoad() {
    this.checkDailyCard();
  },

  onShow() {
    this.checkDailyCard();
  },

  // ── Daily card ──────────────────────────

  checkDailyCard() {
    const today = this._today();
    const stored = wx.getStorageSync('dailyCard');
    this.setData({ dailyDateStr: today });

    if (stored && stored.date === today) {
      this.setData({
        dailyDrawn: true,
        dailyCard: stored.card,
        dailyMessage: stored.message
      });
    } else {
      this.setData({
        dailyDrawn: false,
        dailyCard: null,
        dailyMessage: ''
      });
    }
  },

  showDailyCard() {
    if (this.data.dailyDrawn) return; // already drawn today
    const card = engine.draw(1)[0];
    const msg = this._dailyMessage(card);

    this.setData({
      dailyDrawn: true,
      dailyCard: card,
      dailyMessage: msg
    });

    wx.setStorageSync('dailyCard', {
      date: this._today(),
      card,
      message: msg
    });
  },

  _dailyMessage(card) {
    const ori = card.reversed ? '逆位' : '正位';
    const mean = card.reversed ? (card.rev_text || '') : card.upright;
    const longer = (mean || '').length > 40 ? mean.slice(0, 40) + '…' : mean;
    if (card.reversed) {
      return `${card.name}（${ori}）出现在今日的指引中，提示你注意：${longer}`;
    }
    return `${card.name}（${ori}）照亮今日的道路：${longer}`;
  },

  _today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  // ── Welcome screen ──────────────────────

  onInput(e) {
    this.setData({ question: e.detail.value });
  },

  startReading() {
    const q = (this.data.question || '').trim();
    const question = q || '我的人生方向';
    const cards = engine.draw(3);
    const app = getApp();
    app.globalData.question = question;
    app.globalData.cards = cards;

    this.setData({
      screen: 'reading',
      question,
      displayQuestion: question.length > 16 ? question.slice(0, 16) + '…' : question,
      cards,
      revealedFlags: [false, false, false],
      cardRevealing: -1,
      interpText: '',
      interpBuffer: [],
      aiLoading: false
    });
  },

  // ── Card reveal ─────────────────────────

  revealCard(e) {
    const index = e.currentTarget.dataset.index;
    const { revealedFlags, cards, question } = this.data;

    if (revealedFlags[index]) return; // already revealed
    if (this.data.cardRevealing >= 0) return; // another card animating

    // Start pulse animation
    this.setData({ cardRevealing: index });

    setTimeout(() => {
      const newFlags = [...revealedFlags];
      newFlags[index] = true;

      const card = cards[index];
      const pos = card.position;
      const ori = cardOrientation(card);
      const kw = cardKeywords(card);
      const interp = generateSingleInterpretation(card, index, question);

      const revealedCount = newFlags.filter(Boolean).length;

      let part = '';
      if (revealedCount > 1) part += '\n';
      part += `【${pos}】${card.name} · ${ori}\n  关键词：${kw}\n  ${interp}\n`;

      const buffer = [...this.data.interpBuffer];
      let text = this.data.interpText;

      if (revealedCount === 1) {
        text = '';
        buffer.length = 0;
      }

      buffer.push(part);
      text += part;

      const update = {
        revealedFlags: newFlags,
        cardRevealing: -1,
        interpBuffer: buffer,
        interpText: text
      };

      // All three revealed: add overall reading
      if (revealedCount === 3) {
        const overall = generateOverall(question, cards);
        const tail = '\n── 综合解读（元素尊严算法）──────────────────\n' + overall + '\n';
        buffer.push(tail);
        text += tail;
        update.interpText = text;

        // Trigger AI reading
        if (!this.data.aiLoading) {
          update.aiLoading = true;
          const loading = '\n⟳  AI 深度解读请求中，请稍候...\n';
          buffer.push(loading);
          text += loading;
          update.interpText = text;
          this.setData(update);
          this.fetchAIReading(question, cards, buffer);
          return;
        }
      }

      this.setData(update);
    }, 600);
  },

  // ── AI reading via cloud function ───────

  fetchAIReading(question, cards, buffer) {
    // Try cloud function first; if not available, skip silently
    wx.cloud.callFunction({
      name: 'aiReading',
      data: { question, cards }
    }).then(res => {
      const aiText = res.result || '';
      this.onAIResult(aiText, buffer);
    }).catch(() => {
      this.onAIResult('', buffer);
    });
  },

  onAIResult(text, buffer) {
    if (this.data.screen !== 'reading') return;

    // Replace loading placeholder
    const last = buffer[buffer.length - 1];
    if (last && last.includes('AI 深度解读请求中')) {
      if (text) {
        buffer[buffer.length - 1] = '\n── AI 深度解读 ──────────────────\n' + text + '\n';
      } else {
        buffer.pop();
      }
    }

    const interpText = buffer.join('');
    this.setData({
      aiLoading: false,
      interpText,
      interpBuffer: buffer
    });

    // Save to history
    this.saveReading(interpText);
  },

  // ── Save reading ────────────────────────

  saveReading(interpText) {
    const { question, cards } = this.data;
    wx.cloud.callFunction({
      name: 'readings',
      data: {
        action: 'save',
        question,
        cards: cards.map(c => ({
          name: c.name,
          suit: c.suit,
          num: c.num,
          symbol: c.symbol,
          reversed: c.reversed,
          position: c.position,
          key_u: c.key_u,
          key_r: c.key_r
        })),
        interpText
      }
    }).catch(() => {});
  },

  // ── Back ────────────────────────────────

  goWelcome() {
    this.setData({
      screen: 'welcome',
      question: '',
      cards: [],
      revealedFlags: [false, false, false],
      interpText: '',
      interpBuffer: []
    });
  },

  goProfile() {
    wx.navigateTo({ url: '/pages/profile/profile' });
  }
});
