App({
  onLaunch() {
    wx.cloud.init({ env: 'cloud1-d7g8m7kz0b08803d1' });
    this.login();
  },

  login() {
    // wx.login establishes identity for cloud function calls;
    // cloud.getWXContext() provides the openid server-side.
    wx.login({
      success: () => {
        this.loadUserProfile();
      },
      fail: () => {
        console.warn('wx.login failed');
      }
    });
  },

  loadUserProfile() {
    wx.cloud.callFunction({ name: 'user', data: { action: 'login' } })
      .then(res => {
        if (res.result && res.result.ok) {
          this.globalData.profile = res.result.data;
        }
      })
      .catch(() => {});
  },

  globalData: {
    profile: { nickName: '', avatarUrl: '' },
    question: '',
    cards: [],
    interpBuffer: []
  }
});
