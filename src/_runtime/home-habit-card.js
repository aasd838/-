    return `<div class="${cardClass}" data-vi-type="${habit.hType}" data-habit-id="${habit.id}" style="animation-delay:${index * 0.04}s; --habit-color:${safeColor(habit.color)}">
      <div class="vi-habit-heading">${check}<div class="habit-card-header" data-action="open-detail" data-habit-id="${habit.id}" role="button" tabindex="0" aria-label="تفاصيل ${escapeHtml(habit.name)}">
        <div class="habit-icon-circle">${typeIcon}</div>
        <div class="habit-info">
          <div class="habit-name">${escapeHtml(habit.name)}</div>
          <div class="habit-meta">
            <span>${Habits.scheduleLabel(habit)}</span>
            ${firstReminder?`<bdi class="vi-time">${escapeHtml(firstReminder)}</bdi>`:''}
            <span class="habit-meta-dot"></span>
            <span>قوة ${arDigits(strength)}٪</span>
            ${tagsHtml ? '<span class="habit-meta-dot"></span>' + tagsHtml : ''}
          </div>
        </div>
        <div class="streak-badge ${streakClass}"><svg class="ui-flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-4 0-7-3-7-7 0-3 1-5 4-7 0 3 1 4 2 4 2-2 3-6 2-10 4 3 6 7 6 12 0 5-3 8-7 8Z"/><path d="M12 22c-2 0-3-1.5-3-3s1-2.5 3-4c2 1.5 3 2.5 3 4s-1 3-3 3Z"/></svg><bdi>${arDigits(streak.current)}</bdi></div>
      </div></div>
      <!-- The title above is the only control announced for Details. The strip
           stays tappable for the pointer, but it is out of the accessibility tree
           and out of the tab order so a screen reader hears one control, not two
           with the same name. -->
      <div class="row-dots day-grid" data-action="open-detail" data-habit-id="${habit.id}" aria-hidden="true">${daysHtml}</div>
      <div class="row-controls">${quantHtml}${this.multiRowHtml(habit)}${this.checklistHtml(habit)}</div>
      <details class="row-more">
        <summary><span>المزيد</span><span class="row-more-strength">قوة <bdi>${arDigits(strength)}٪</bdi></span></summary>
        <div class="row-more-body">
          ${this.flexRiskHtml(habit)}${miniAdvice}
          ${low || prominentMini ? mini : ''}
          ${this.habitPlanActions(habit)}
          ${low || prominentMini ? '' : mini}
          <div class="habit-strength">
            <div class="strength-track"><div class="strength-fill" style="width:${strength}%; background:${strengthColor};"></div></div>
            <div class="strength-percent">${arDigits(strength)}٪</div>
          </div>
          ${this.flexCard(habit)}${this.connectedCounts('card',[habit])}${STABILIZE_OPT_IN && habit.hType==='quant'?StablePolicies.raiseHtml(habit):''}
        </div>
      </details>
    </div>`;
