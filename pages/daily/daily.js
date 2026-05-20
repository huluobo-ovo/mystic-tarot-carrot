const { TarotEngine } = require('../../utils/engine');
const engine = new TarotEngine();

Page({
  data: {
    dailyDrawn: false,
    dailyCard: null,
    dailyMessage: '',
    dailyDateStr: ''
  },

  onShow() {
    this.checkDailyCard();
    // Update tabBar selection
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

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

  drawDaily() {
    if (this.data.dailyDrawn) return;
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
    const longer = (mean || '').length > 50 ? mean.slice(0, 50) + '…' : mean;
    if (card.reversed) {
      return `${card.name}（${ori}）出现在今日的指引中\n\n提示你注意：${longer}`;
    }
    return `${card.name}（${ori}）照亮今日的道路\n\n${longer}`;
  },

  _today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
});
