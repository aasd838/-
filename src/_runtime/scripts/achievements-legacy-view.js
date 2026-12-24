    const cards = all.map(a => `
      <div class="achievement-card ${a.unlocked ? '' : 'locked'}">
        <div class="achievement-icon">${a.icon}</div>
        <div class="achievement-title">${a.title}</div>
        ${a.level ? `<span class="ach-level ach-level-${a.level}">${({ bronze: 'برونزي', silver: 'فضي', gold: 'ذهبي' })[a.level]}</span>` : ''}
        <div class="achievement-desc">${a.desc}</div>
        ${(!a.unlocked && a.metric) ? `<div class="ach-progress"><div class="ach-progress-fill" style="width:${Math.round(a.cur / a.goal * 100)}%"></div></div><div class="achievement-desc">${a.cur} / ${a.goal}</div>` : ''}
      </div>
    `).join('');
    // الهدف الجاي (حكم المجلس): أقرب إنجاز مقفول بنسبة تقدّمه — الجهد يتضاعف قرب هدف مرئي
    const next = all.filter(a => !a.unlocked && a.metric && a.cur > 0).sort((x, y) => (y.cur / y.goal) - (x.cur / x.goal))[0];
    const nextHtml = next ? `<div class="insight-card" style="padding:16px;"><div class="insight-card-title">الهدف الجاي</div><div style="font-weight:700">${next.icon} ${next.title}</div><div class="achievement-desc">${next.desc}: ${next.cur} / ${next.goal}</div><div class="ach-progress"><div class="ach-progress-fill" style="width:${Math.round(next.cur / next.goal * 100)}%"></div></div></div>` : '';
    this.el('otherView').innerHTML = `<div class="achievements-container">
      <div class="insight-card" style="text-align:center; padding:24px;">
        <div class="insight-hero-number" style="font-size:48px;">${unlocked}/${all.length}</div>
        <div class="insight-hero-label" style="margin-top:8px;">إنجازات مفتوحة</div>
      </div>
      ${nextHtml}
      <div class="achievements-grid">${cards}</div>
    </div>`;
