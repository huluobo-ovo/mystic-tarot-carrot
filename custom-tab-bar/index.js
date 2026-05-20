Component({
  data: {
    selected: 1,
    list: [
      { pagePath: '/pages/daily/daily', text: '今日指引', icon: '✦' },
      { pagePath: '/pages/index/index', text: '首页', icon: '◇' },
      { pagePath: '/pages/profile/profile', text: '个人中心', icon: '☽' }
    ]
  },

  methods: {
    switchTab(e) {
      const index = e.currentTarget.dataset.index;
      const item = this.data.list[index];
      wx.switchTab({ url: item.pagePath });
    }
  }
});
