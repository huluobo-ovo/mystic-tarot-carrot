const app = getApp();

Page({
  data: {
    profile: { nickName: '', avatarUrl: '' },
    uid: '',
    readings: [],
    expandedId: null,
    loading: false
  },

  onShow() {
    // Reload profile from global data
    const p = app.globalData.profile || { nickName: '', avatarUrl: '' };
    this.setData({
      profile: p,
      uid: p.nickName ? p.nickName.slice(0, 2) + '****' : ''
    });
    this.loadReadings();
  },

  // ── Avatar ──────────────────────────────

  onChooseAvatar(e) {
    const avatarUrl = e.detail.avatarUrl;
    const nickName = this.data.profile.nickName || '';
    this.setData({ 'profile.avatarUrl': avatarUrl });
    app.globalData.profile.avatarUrl = avatarUrl;
    // Save to cloud
    wx.cloud.callFunction({
      name: 'user',
      data: { action: 'update', avatarUrl, nickName }
    });
  },

  // ── Nickname ────────────────────────────

  onNicknameSave(e) {
    const nickName = e.detail.value.trim();
    if (!nickName) return;
    const avatarUrl = this.data.profile.avatarUrl || '';
    this.setData({
      'profile.nickName': nickName,
      uid: nickName.slice(0, 2) + '****'
    });
    app.globalData.profile.nickName = nickName;
    // Save to cloud
    wx.cloud.callFunction({
      name: 'user',
      data: { action: 'update', avatarUrl, nickName }
    });
  },

  // ── Readings ────────────────────────────

  loadReadings() {
    this.setData({ loading: true });
    wx.cloud.callFunction({ name: 'readings', data: { action: 'list' } })
      .then(res => {
        if (res.result && res.result.ok) {
          const readings = res.result.data.map(r => ({
            ...r,
            dateStr: this.formatDate(r.createdAt)
          }));
          this.setData({ readings });
        }
      })
      .catch(() => {})
      .finally(() => this.setData({ loading: false }));
  },

  toggleExpand(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      expandedId: this.data.expandedId === id ? null : id
    });
  },

  deleteReading(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条占卜记录吗？',
      confirmColor: '#c87878',
      success: (res) => {
        if (!res.confirm) return;
        wx.cloud.callFunction({
          name: 'readings',
          data: { action: 'delete', readingId: id }
        }).then(() => {
          const readings = this.data.readings.filter(r => r._id !== id);
          this.setData({ readings, expandedId: null });
        });
      }
    });
  },

  // ── Helpers ─────────────────────────────

  formatDate(ts) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day} ${h}:${min}`;
  },

  goHome() {
    wx.navigateBack();
  }
});
