/**
 * Bé Chăm Ngoan — Main Application Logic (Stitch v2 UI Project 226950112524037095)
 */

const ICONS = ['🪥', '📚', '🧸', '🛏️', '🍚', '🏃', '🚿', '🎹', '🥦', '🎒'];
const TARGET_DAYS_OPTIONS = [1, 2, 3, 5, 7, 14, 30];

function isHabitCompleted(habit) {
  if (!habit) return false;
  return (habit.currentStreak || 0) >= habit.targetDays || Boolean(habit.forceCompleted);
}

// Habit icon positions in the adventure sprite
const SPRITE_MAP = {
  '🪥': 'sp-toothbrush',
  '📚': 'sp-books',
  '🧸': 'sp-teddy',
  '🛏️': 'sp-bed',
  '🍚': 'sp-rice',
  '🏃': 'sp-shoe',
  '🚿': 'sp-shower',
  '🎹': 'sp-piano',
  '🥦': 'sp-broccoli',
  '🎒': 'sp-backpack',
  '🎁': 'sp-chest',
  '🔥': 'sp-flame',
  '⭐': 'sp-star',
  '🔒': 'sp-lock',
  '🏆': 'sp-trophy',
  '👑': 'sp-crown',
};

function renderHabitVisual(iconKey, imgClass = 'w-full h-full object-cover', spriteSize = 'w-14 h-14') {
  const spClass = SPRITE_MAP[iconKey];
  if (spClass) {
    return `<span class="sprite-icon ${spClass} ${spriteSize}" aria-hidden="true"></span>`;
  }
  return `<span class="sprite-icon sp-star ${spriteSize}" aria-hidden="true"></span>`;
}

function stripEmojis(str) {
  return String(str || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const state = {
  habits: [],
  logs: [],
  claimedRewards: [],
  mode: 'kid', // 'kid' | 'parent'
  kidTab: 'home', // 'home' | 'trophy' | 'rewards'
  parentTab: 'review', // 'review' | 'manage' | 'storage'
  activeCaptureHabitId: null,
  pendingCompressedPhoto: null,
  cameraStream: null,
  cameraFacingMode: 'user',
  gateExpectedAnswer: null,
  gateOnSuccess: null,
  formIcon: ICONS[0],
  formTargetDays: 7,
  formRequirePhoto: true,
  pendingDeleteHabitId: null,
};

// ==================== HELPERS ====================
function $(id) {
  return document.getElementById(id);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTimestamp(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm} - ${dd}/${mo}/${yyyy}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

let toastTimer = null;
function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2500);
}

// Stitch Interactive Star Burst Effect
function spawnStars(x, y) {
  const colors = ['text-star-gold', 'text-quest-orange', 'text-treasure-purple', 'text-quest-green'];
  for (let i = 0; i < 8; i++) {
    const star = document.createElement('span');
    star.className = 'sprite-icon sp-star w-6 h-6 star-burst';
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    const angle = (Math.PI * 2 * i) / 8;
    star.style.setProperty('--tx', `${Math.cos(angle) * 52}px`);
    star.style.setProperty('--ty', `${Math.sin(angle) * 52}px`);
    document.body.appendChild(star);
    setTimeout(() => star.remove(), 750);
  }
}

function fireConfetti(big = false) {
  if (typeof window.confetti !== 'function') return;
  const colors = ['#FF8559', '#46C96E', '#FFC847', '#A97FF5', '#FF8FB8', '#52A9FF'];

  if (!big) {
    window.confetti({
      particleCount: 70,
      spread: 72,
      origin: { y: 0.6 },
      zIndex: 120,
      colors,
    });
    return;
  }

  // Grand multi-wave celebration fireworks show above the modal!
  window.confetti({
    particleCount: 100,
    spread: 95,
    startVelocity: 45,
    origin: { x: 0.5, y: 0.48 },
    zIndex: 120,
    colors,
  });

  setTimeout(() => {
    window.confetti({
      particleCount: 60,
      angle: 60,
      spread: 68,
      origin: { x: 0.05, y: 0.65 },
      zIndex: 120,
      colors,
    });
    window.confetti({
      particleCount: 60,
      angle: 120,
      spread: 68,
      origin: { x: 0.95, y: 0.65 },
      zIndex: 120,
      colors,
    });
  }, 420);

  setTimeout(() => {
    window.confetti({
      particleCount: 80,
      spread: 115,
      startVelocity: 32,
      origin: { x: 0.5, y: 0.22 },
      zIndex: 120,
      colors,
    });
  }, 900);
}

// ==================== STREAK LOGIC ====================
async function evaluateStreakResets() {
  const todayStr = getDateString(new Date());
  const yesterdayStr = getDateString(new Date(Date.now() - 86400000));

  for (const habit of state.habits) {
    if (habit.currentStreak <= 0) continue;
    if (isHabitCompleted(habit)) continue;

    const habitLogs = state.logs.filter((l) => l.habitId === habit.id);
    const hasRecentValidLog = habitLogs.some(
      (l) =>
        (l.dateString === todayStr || l.dateString === yesterdayStr) &&
        (l.status === 'approved' || l.status === 'pending')
    );

    if (!hasRecentValidLog) {
      habit.currentStreak = 0;
      await HabitDB.saveHabit(habit);
    }
  }
}

function getTodayLogForHabit(habitId) {
  const todayStr = getDateString(new Date());
  return state.logs.find((l) => l.habitId === habitId && l.dateString === todayStr) || null;
}

// ==================== DATA SYNC & RENDER ====================
async function refreshData() {
  state.habits = await HabitDB.getAllHabits();
  state.logs = await HabitDB.getAllLogs();
  state.claimedRewards = (await HabitDB.getSetting('claimedRewards')) || [];
  await evaluateStreakResets();
  renderAll();
}

function renderAll() {
  if (state.mode === 'kid') {
    $('kid-view').classList.remove('hidden');
    $('parent-view').classList.add('hidden');
    renderKidView();
  } else {
    $('kid-view').classList.add('hidden');
    $('parent-view').classList.remove('hidden');
    renderParentView();
  }
}

// ==================== SCREENS 1 & 2: KID VIEW RENDER ====================
function renderKidView() {
  const totalStreaks = state.habits.reduce((sum, h) => sum + (h.currentStreak || 0), 0);
  $('total-streaks').textContent = totalStreaks;

  const approvedCount = state.logs.filter((l) => l.status === 'approved').length;
  $('kid-level-text').textContent = `Lv. ${approvedCount}`;

  const latestLegacyCompletion = new Map();
  for (const reward of state.claimedRewards) {
    if (!reward.habitId) continue;
    const previous = latestLegacyCompletion.get(reward.habitId) || 0;
    latestLegacyCompletion.set(reward.habitId, Math.max(previous, reward.claimedAt));
  }
  const missions = state.habits.map((habit) => ({
    habit,
    todayStatus: getTodayLogForHabit(habit.id)?.status,
    completed: isHabitCompleted(habit),
  }));
  const currentMissions = missions.filter(({ habit, completed }) => {
    if (completed) return false;
    const legacyDate = latestLegacyCompletion.get(habit.id);
    // The old claim flow reset the habit. Keep those completed missions archived
    // unless the child already started another cycle.
    return !legacyDate || (habit.currentStreak || 0) > 0 ||
      state.logs.some((log) => log.habitId === habit.id && log.timestamp > legacyDate);
  });
  const completedHabits = missions.filter(({ completed }) => completed).map(({ habit }) => habit);
  const doneTodayCount = missions.filter(({ todayStatus }) => todayStatus === 'approved' || todayStatus === 'pending').length;
  $('today-done-count').textContent = `${doneTodayCount}/${state.habits.length}`;

  const remainingToday = currentMissions.filter(({ todayStatus }) => todayStatus !== 'pending' && todayStatus !== 'approved').length;

  const pendingCount = state.logs.filter((l) => l.status === 'pending').length;
  if ($('top-pending-dot')) $('top-pending-dot').classList.toggle('hidden', pendingCount === 0);

  const isHome = state.kidTab === 'home';
  const isTrophy = state.kidTab === 'trophy';

  $('kid-home-tab').classList.toggle('hidden', !isHome);
  $('kid-trophy-tab').classList.toggle('hidden', !isTrophy);
  $('trophy-metrics-strip').classList.toggle('hidden', !isTrophy);

  // Header Title
  $('kid-header-title').textContent = isTrophy ? 'Bảng Thành Tích!' : 'Bé Chăm Ngoan';

  // Badge on Nhiệm Vụ tab when viewing Thành Tích
  const homeBadge = $('tab-home-badge');
  if (!isHome && remainingToday > 0) {
    homeBadge.textContent = remainingToday;
    homeBadge.classList.remove('hidden');
  } else {
    homeBadge.classList.add('hidden');
  }

  const completionBadge = $('tab-trophy-badge');
  completionBadge.textContent = completedHabits.length;
  completionBadge.classList.toggle('hidden', completedHabits.length === 0);
  $('top-tab-trophy').setAttribute('aria-label',
    completedHabits.length ? `Thành tích, ${completedHabits.length} nhiệm vụ hoàn thành` : 'Thành tích');

  $('top-tab-home').setAttribute('aria-selected', String(isHome));
  $('top-tab-trophy').setAttribute('aria-selected', String(isTrophy));

  if (isTrophy) {
    renderKidTrophyView(totalStreaks, completedHabits);
    return;
  }

  // Render Screen 1: Mission List
  const container = $('kid-habits-list');
  $('kid-empty-state').classList.toggle('hidden', state.habits.length > 0);
  $('kid-all-done-state').classList.toggle('hidden', state.habits.length === 0 || currentMissions.length > 0);

  container.innerHTML = currentMissions
    .map(({ habit, todayStatus }) => {
      const isRejectedToday = todayStatus === 'rejected';
      const pct = Math.min(100, Math.round(((habit.currentStreak || 0) / habit.targetDays) * 100));
      const remainingDays = Math.max(0, habit.targetDays - (habit.currentStreak || 0));

      const actionCta = todayStatus === 'approved'
        ? `
          <span class="home-card-status home-card-done">
            <span>Xong hôm nay</span>
          </span>
        `
        : todayStatus === 'pending'
        ? `
          <div class="home-card-status home-card-pending">
            <span>Chờ duyệt</span>
          </div>
        `
        : `
          <button
            type="button"
            data-action="complete-habit"
            data-habit-id="${habit.id}"
            class="home-action"
          >
            <span class="ui-sprite ui-rocket w-5 h-5" aria-hidden="true"></span>
            <span>Bắt đầu</span>
          </button>
        `;

      const pillText = isRejectedToday ? 'Làm lại nhé' : `Còn ${remainingDays} ngày`;

      return `
        <article class="home-mission${todayStatus === 'approved' || todayStatus === 'pending' ? ' home-mission-with-ribbon' : ''}">
          <button type="button" class="home-mission-detail" data-action="view-trophy-detail" data-habit-id="${habit.id}">
            <span class="home-mission-visual" aria-hidden="true">
              ${renderHabitVisual(habit.icon, 'w-full h-full object-cover rounded-xl', 'home-mission-icon')}
            </span>
            <span class="home-mission-copy">
              <span class="home-mission-title">${escapeHtml(habit.title)}</span>
              <span class="home-mission-reward">
                <span class="sprite-icon sp-chest" aria-hidden="true"></span>
                <span>Quà: ${escapeHtml(stripEmojis(habit.reward))}</span>
              </span>
              <span class="home-mission-progress">
                <span class="home-progress-track" aria-hidden="true">
                  <span style="width: ${pct}%"></span>
                </span>
              </span>
              <span class="home-mission-pill counter-pill">${pillText}</span>
            </span>
          </button>
          ${actionCta}
        </article>
      `;
    })
    .join('');
}

// ==================== SCREEN 2: BẢNG THÀNH TÍCH RENDER ====================
function renderKidTrophyView(totalStreaks, completedHabits) {
  const approvedCount = state.logs.filter((log) => log.status === 'approved').length;

  const cards = [
    ...completedHabits.map((habit) => renderTrophyCard(habit)),
    ...state.claimedRewards.map((reward) => renderTrophyCard(reward, true)),
  ];
  $('trophy-rewards-count').textContent = cards.length;
  $('trophy-approved-count').textContent = approvedCount;
  $('trophy-best-streak').textContent = totalStreaks;

  $('trophy-empty-state').classList.toggle('hidden', cards.length > 0);
  $('trophy-completed-list').innerHTML = cards.length > 0
    ? `<section class="trophy-group">
         <h2 class="home-sign">Nhiệm vụ hoàn thành</h2>
         <div class="trophy-card-list">${cards.join('')}</div>
       </section>`
    : '';
}

function renderTrophyCard(item, claimed = false) {
  const habitId = claimed ? item.habitId || '' : item.id;
  const completedDays = claimed
    ? item.completedDays ?? item.targetDays
    : Math.min(item.targetDays, item.currentStreak || 0);
  const earlyApproved = Boolean(claimed ? item.earlyApproved : item.forceCompleted)
    && completedDays < item.targetDays;

  return `
    <article class="home-mission home-mission-with-ribbon">
      <button type="button" class="home-mission-detail" data-action="view-trophy-detail"
        data-habit-id="${habitId}" data-reward-id="${claimed ? item.id : ''}">
        <span class="home-mission-visual" aria-hidden="true">
          ${renderHabitVisual(item.icon, 'w-full h-full object-cover rounded-xl', 'home-mission-icon')}
        </span>
        <span class="home-mission-copy">
          <span class="home-mission-title">${escapeHtml(item.title)}</span>
          <span class="home-mission-reward">
            <span class="sprite-icon sp-chest" aria-hidden="true"></span>
            <span>Quà: ${escapeHtml(stripEmojis(item.reward))}</span>
          </span>
          <span class="home-mission-pill counter-pill">
            ${completedDays}/${item.targetDays} ngày${earlyApproved ? ' · Ba mẹ duyệt' : ''}
          </span>
        </span>
      </button>
      <span class="home-card-status home-card-done">Hoàn thành</span>
    </article>
  `;
}

function openTrophyDetailModal(habitId, rewardId = '', options = {}) {
  SoundFX.ting();
  const habit = state.habits.find((h) => h.id === habitId);
  const rewardItem = state.claimedRewards.find((r) => r.id === rewardId);
  const isParentReviewMode = Boolean(options && options.parentReviewMode);

  const mission = rewardItem || habit;
  const title = mission?.title ?? 'Hành trình kho báu';
  const icon = mission?.icon ?? '🏆';
  const rewardText = mission?.reward ?? '';
  const targetDays = mission?.targetDays ?? 7;
  const rawStreak = rewardItem
    ? rewardItem.completedDays !== undefined
      ? rewardItem.completedDays
      : targetDays
    : habit
    ? habit.currentStreak
    : 0;
  const isEarlyApprovedDetail = rewardItem
    ? Boolean(rewardItem.earlyApproved) && rawStreak < targetDays
    : Boolean(habit && habit.forceCompleted) && rawStreak < targetDays;

  $('trophy-detail-icon').innerHTML = renderHabitVisual(icon, 'w-full h-full object-cover', 'w-8 h-8');
  $('trophy-detail-name').textContent = title;
  const earlyApproval = $('trophy-detail-early');
  earlyApproval.textContent = isEarlyApprovedDetail ? `Hoàn thành ${rawStreak}/${targetDays} ngày · Ba mẹ duyệt` : '';
  earlyApproval.classList.toggle('hidden', !isEarlyApprovedDetail);

  const habitLogs = habitId
    ? state.logs.filter((l) => l.habitId === habitId && (!rewardItem || l.timestamp <= rewardItem.claimedAt)).reverse()
    : [];
  const approvedLogs = habitLogs.filter((l) => l.status === 'approved');
  const pendingLog = rewardItem ? null : habitLogs.find((l) => l.status === 'pending');
  const rejectedLogs = habitLogs.filter((l) => l.status === 'rejected');

  const completedCount = rewardItem ? rawStreak : Math.min(targetDays, Math.max(rawStreak || 0, approvedLogs.length));

  const stagesHtml = [];
  for (let day = 1; day <= targetDays; day++) {
    const dayBadge = `<span class="journey-number" aria-hidden="true">${day}</span>`;
    const isCompleted = day <= completedCount;
    const isCurrentPending = !isCompleted && day === completedCount + 1 && !!pendingLog;
    // Align approved logs from the latest completed day backwards so newly approved check-in photos always show on the newest completed day!
    const alignedLogIdx = approvedLogs.length - 1 - (completedCount - day);
    const logForDay = isCompleted && alignedLogIdx >= 0 ? approvedLogs[alignedLogIdx] : null;

    if (isCompleted) {
      // Display actual check-in proof photo (tap to zoom), or habit visual if no photo was taken
      const thumbHtml =
        logForDay && logForDay.photoBlob
          ? `<div class="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden border-2 border-quest-green cursor-pointer shadow-sm bg-parchment-cream">
               <img
                 src="${logForDay.photoBlob}"
                 alt="Ảnh check-in ngày ${day}"
                 data-action="zoom-photo"
                 data-caption="${escapeHtml(title)} • Ảnh check-in Ngày ${day}/${targetDays}"
                 class="w-full h-full object-cover"
               />
             </div>`
          : `<div class="w-16 h-16 flex-shrink-0 rounded-xl overflow-hidden flex items-center justify-center">
               ${renderHabitVisual(icon, 'w-full h-full object-cover rounded-xl', 'w-14 h-14')}
             </div>`;

      stagesHtml.push(`
        <div class="relative z-10 flex items-center gap-3">
          <div class="journey-stage-icon">
            ${dayBadge}
            <span class="ui-sprite ui-check w-6 h-6" aria-hidden="true"></span>
          </div>
          <article class="journey-panel journey-panel-done flex-1 min-w-0 flex items-center justify-between gap-2.5 p-3 rounded-xl bg-light-surface shadow-md">
            <div class="flex flex-col gap-1 min-w-0">
              <span class="journey-status-label status-ribbon status-ribbon-green">
                Ngày ${day} • Đã vượt qua!
              </span>
              <div class="flex items-center gap-1.5 text-light-on-surface">
                <span class="ui-sprite ui-clock w-4 h-4" aria-hidden="true"></span>
                <span class="font-mono text-xs sm:text-sm tabular-nums">${logForDay ? formatTimestamp(logForDay.timestamp) : 'Đã hoàn thành'}</span>
              </div>
            </div>
            ${thumbHtml}
          </article>
        </div>
      `);
    } else if (isCurrentPending) {
      // Display pending check-in photo so kid & parent see check-in photo right away!
      const pendingThumbHtml = pendingLog.photoBlob
        ? `<div class="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden border-2 border-star-gold cursor-pointer shadow-sm bg-parchment-cream">
             <img
               src="${pendingLog.photoBlob}"
               alt="Ảnh check-in ngày ${day}"
               data-action="zoom-photo"
               data-caption="${escapeHtml(title)} • Ảnh check-in Ngày ${day}/${targetDays} (Chờ duyệt)"
               class="w-full h-full object-cover"
             />
           </div>`
        : '';

      stagesHtml.push(`
        <div class="relative z-10 flex items-center gap-3">
          <div class="journey-stage-icon">
            ${dayBadge}
            <span class="ui-sprite ui-hourglass w-6 h-6" aria-hidden="true"></span>
          </div>
          <article class="journey-panel flex-1 min-w-0 flex flex-col gap-2.5 p-3 rounded-xl bg-parchment-warm border-2 border-star-gold shadow-md">
            <div class="flex items-center justify-between gap-2.5">
              <div class="flex flex-col gap-1 min-w-0">
                <span class="journey-status-label status-ribbon status-ribbon-amber">
                  Ngày ${day} • Chờ ba mẹ duyệt
                </span>
                <span class="font-mono text-xs sm:text-sm text-light-on-surface tabular-nums">${formatTimestamp(pendingLog.timestamp)}</span>
              </div>
              ${pendingThumbHtml}
            </div>
            <div class="journey-review-actions flex flex-wrap items-center gap-2 pt-2 border-t border-star-gold/50">
              <button
                type="button"
                data-action="quick-approve-log"
                data-log-id="${pendingLog.id}"
                data-habit-id="${habit ? habit.id : ''}"
                data-parent-mode="${isParentReviewMode ? '1' : '0'}"
                class="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-quest-green text-white btn-3d-green font-label text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <span class="ui-sprite ui-check w-4 h-4" aria-hidden="true"></span>
                <span>Ba mẹ duyệt nhanh</span>
              </button>
              <button
                type="button"
                data-action="quick-reject-log"
                data-log-id="${pendingLog.id}"
                data-habit-id="${habit ? habit.id : ''}"
                data-parent-mode="${isParentReviewMode ? '1' : '0'}"
                class="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-light-error text-white btn-3d-red font-label text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <span class="ui-sprite ui-cross w-4 h-4" aria-hidden="true"></span>
                <span>Chưa đạt</span>
              </button>
            </div>
          </article>
        </div>
      `);
    } else {
      stagesHtml.push(`
        <div class="relative z-10 flex items-center gap-3">
          <div class="journey-stage-icon">
            ${dayBadge}
            <span class="sprite-icon sp-lock w-5 h-5 drop-shadow" aria-hidden="true"></span>
          </div>
          <div class="journey-panel flex-1 min-w-0 flex items-center justify-between gap-2 px-4 py-3 rounded-full bg-light-surface border-2 border-light-outline-variant shadow-sm">
            <span class="font-body text-sm sm:text-base font-bold text-light-on-surface-variant">Ngày ${day} • Thử thách phía trước</span>
            <span class="sprite-icon sp-star w-6 h-6 opacity-50" aria-hidden="true"></span>
          </div>
        </div>
      `);
    }
  }

  if (rejectedLogs.length > 0) {
    stagesHtml.push(`
      <div class="relative z-10 flex items-center gap-gutter-md">
        <div class="w-12 h-12 flex-shrink-0 rounded-full bg-light-error-container text-light-error border-2 border-light-error shadow-md flex items-center justify-center">
          <span class="ui-sprite ui-flip w-6 h-6" aria-hidden="true"></span>
        </div>
        <div class="flex-1 px-gutter-md py-gutter-sm rounded-xl bg-light-error-container/80 border border-light-error text-light-on-error-container">
          <p class="font-label text-label-sm">Chướng ngại vật: Có ${rejectedLogs.length} lần ba mẹ nhắc làm lại cho tốt hơn!</p>
        </div>
      </div>
    `);
  }

  $('trophy-detail-timeline').innerHTML = `
    <!-- Superhero Kid + Starting Parchment Banner (Stitch Screen 3 Exact) -->
    <section class="journey-origin">
      <img src="./assets/adventure-mascot.webp" width="640" height="592" alt="" class="journey-mascot" />

      <div class="journey-start relative z-20 flex items-center gap-gutter-md p-gutter-md rounded-xl bg-parchment-warm border-2 border-wood-brown shadow-lg">
        <span class="sprite-icon sp-star w-12 h-12 shrink-0 animate-twinkle drop-shadow" aria-hidden="true"></span>
        <div class="flex flex-col gap-0.5">
          <h3 class="font-headline text-xl text-light-primary leading-tight">ĐIỂM XUẤT PHÁT</h3>
          <p class="font-body text-base font-bold text-light-on-surface text-pretty">
            Bắt đầu hành trình ${targetDays} ngày của siêu nhân!
          </p>
        </div>
      </div>
    </section>

    <!-- Vertical Golden Journey Path -->
    <main class="relative flex flex-col gap-3.5 pl-gutter-xs">
      <div class="absolute left-7 top-6 bottom-6 w-2 rounded-full bg-star-gold shadow-sm z-0" aria-hidden="true"></div>
      ${stagesHtml.join('')}
    </main>

    <!-- Treasure destination -->
    <section class="journey-destination">
      <h3 class="journey-destination-title">Đích đến kho báu</h3>

      <div
        data-action="preview-treasure-reward"
        data-title="${escapeHtml(title)}"
        data-reward="${escapeHtml(stripEmojis(rewardText || 'Phần thưởng đặc biệt'))}"
        data-days="${targetDays}"
        data-progress="${Math.min(targetDays, rawStreak || 0)}"
        data-complete="${Boolean(rewardItem || (habit && isHabitCompleted(habit)))}"
        class="journey-reward flex items-center gap-3 p-3 pt-6 rounded-xl bg-parchment-warm border-2 border-star-gold shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
      >
        <div class="w-16 h-16 flex-shrink-0 flex items-center justify-center animate-float">
          <img src="./assets/adventure-chest.webp" width="462" height="480" alt="" class="w-full h-full object-contain drop-shadow-md" />
        </div>
        <div class="flex-1 flex flex-col gap-1 min-w-0">
          <h3 class="font-headline text-xl sm:text-2xl text-treasure-purple-dark leading-tight">
            ${escapeHtml(stripEmojis(rewardText || 'Phần thưởng đặc biệt'))}
          </h3>
          <p class="font-body text-sm font-bold text-light-on-surface-variant text-pretty">
            Chạm để xem kho báu
          </p>
        </div>
      </div>
    </section>

    ${
      isParentReviewMode && habit && (habit.currentStreak || 0) < habit.targetDays
        ? `
          <section class="flex flex-col gap-3 p-4 rounded-xl bg-light-surface border-2 border-treasure-purple shadow-xl mt-1">
            <div class="flex items-center gap-2">
              <span class="sprite-icon sp-trophy w-6 h-6 shrink-0" aria-hidden="true"></span>
              <h3 class="font-headline text-lg text-treasure-purple-dark leading-tight">
                Quyết định của Ba Mẹ (${habit.currentStreak || 0}/${habit.targetDays} ngày)
              </h3>
            </div>
            <p class="font-body text-sm font-bold text-light-on-surface-variant">
              ${
                habit.forceCompleted
                  ? `Ba mẹ đã duyệt hoàn thành đặc cách (${habit.currentStreak || 0}/${habit.targetDays} ngày). Nhiệm vụ đã chuyển sang Thành tích.`
                  : `Sau khi xem chi tiết các ngày và ảnh check-in ở trên, ba mẹ có muốn đánh dấu nhiệm vụ này vẫn hoàn thành (${habit.currentStreak || 0}/${habit.targetDays}) không?`
              }
            </p>
            ${
              habit.forceCompleted
                ? `
                  <div class="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-action="close-detail-modal"
                      class="btn-3d py-2.5 px-4 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-sm font-extrabold"
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      data-action="confirm-undo-force-complete"
                      data-habit-id="${habit.id}"
                      class="btn-3d py-2.5 px-4 rounded-full bg-light-error-container text-light-on-error-container border border-light-error font-label text-sm font-extrabold"
                    >
                      Hoàn tác duyệt
                    </button>
                  </div>
                `
                : `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-action="confirm-force-complete"
                      data-habit-id="${habit.id}"
                      class="w-full inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-full bg-quest-green text-white btn-3d-green font-label text-sm sm:text-base font-extrabold"
                    >
                      <span class="ui-sprite ui-check w-5 h-5" aria-hidden="true"></span>
                      <span>Xác nhận hoàn thành (${habit.currentStreak || 0}/${habit.targetDays})</span>
                    </button>
                    <button
                      type="button"
                      data-action="close-detail-modal"
                      class="btn-3d w-full py-3 px-4 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-sm sm:text-base font-extrabold"
                    >
                      Để bé làm tiếp
                    </button>
                  </div>
                `
            }
          </section>
        `
        : ''
    }
  `;

  $('trophy-detail-modal').classList.remove('hidden');
}

// ==================== SCREENS 4, 5, 6: GÓC BA MẸ RENDER ====================
async function renderParentView() {
  const pendingLogs = state.logs.filter((l) => l.status === 'pending');

  const badge = $('parent-pending-badge');
  if (pendingLogs.length > 0) {
    badge.textContent = pendingLogs.length;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  const isReview = state.parentTab === 'review';
  const isManage = state.parentTab === 'manage';
  const isStorage = state.parentTab === 'storage';

  $('parent-tab-review').classList.toggle('hidden', !isReview);
  $('parent-tab-manage').classList.toggle('hidden', !isManage);
  $('parent-tab-storage').classList.toggle('hidden', !isStorage);

  $('tab-review-btn').setAttribute('aria-selected', String(isReview));
  $('tab-manage-btn').setAttribute('aria-selected', String(isManage));
  $('tab-storage-btn').setAttribute('aria-selected', String(isStorage));

  if (isReview) {
    renderParentReviewTab(pendingLogs);
  } else if (isManage) {
    renderParentManageTab();
  } else {
    await renderParentStorageTab();
  }
}

function renderParentReviewTab(pendingLogs) {
  const container = $('parent-logs-list');
  const emptyEl = $('parent-logs-empty');

  if (pendingLogs.length === 0) {
    container.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  const habitMap = new Map(state.habits.map((h) => [h.id, h]));

  container.innerHTML = pendingLogs
    .map((log) => {
      const habit = habitMap.get(log.habitId) || { title: 'Nhiệm vụ đã xóa', icon: '🏆', currentStreak: 0, targetDays: 7 };

      const photoHtml = log.photoBlob
        ? `<div class="relative w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden border-2 border-light-outline-variant shadow-sm cursor-pointer">
             <img
               src="${log.photoBlob}"
               alt="Ảnh bằng chứng"
               data-action="zoom-photo"
               data-caption="${escapeHtml(habit.title)} • ${formatTimestamp(log.timestamp)}"
               class="w-full h-full object-cover"
             />
             <span class="pointer-events-none absolute bottom-1 right-1 w-7 h-7 rounded-full bg-light-surface-bright text-sky-blue shadow flex items-center justify-center">
               <span class="ui-sprite ui-zoom w-4 h-4" aria-hidden="true"></span>
             </span>
           </div>`
        : `<div class="w-24 h-24 flex-shrink-0 rounded-lg border-2 border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-col items-center justify-center gap-gutter-xs p-gutter-xs">
             <div class="w-12 h-12 rounded-md overflow-hidden flex items-center justify-center">
               ${renderHabitVisual(habit.icon, 'w-full h-full object-cover', 'w-10 h-10')}
             </div>
             <span class="font-label text-label-sm text-light-on-surface-variant">Không ảnh</span>
           </div>`;

      const reviewActions = `
            <div class="grid grid-cols-2 gap-gutter-sm mt-1">
              <button
                type="button"
                data-action="approve-log"
                data-log-id="${log.id}"
                class="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-quest-green text-white btn-3d-green font-label text-label-md"
              >
                <span class="ui-sprite ui-check w-5 h-5" aria-hidden="true"></span>
                <span>Giỏi quá!</span>
              </button>
              <button
                type="button"
                data-action="reject-log"
                data-log-id="${log.id}"
                class="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-light-error text-white btn-3d-red font-label text-label-md"
              >
                <span class="ui-sprite ui-cross w-5 h-5" aria-hidden="true"></span>
                <span>Chưa đạt</span>
              </button>
            </div>
      `;

      return `
        <article class="flex flex-col gap-gutter-sm p-gutter-md rounded-lg bg-light-surface border-2 ${
          log.photoBlob ? 'border-star-gold' : 'border-light-outline-variant'
        } shadow-md">
          <div class="flex items-center gap-gutter-md">
            ${photoHtml}
            <div class="flex-1 flex flex-col gap-gutter-xs min-w-0">
              <h2 class="font-title text-title-md text-light-on-surface leading-tight">
                ${escapeHtml(habit.title)}
              </h2>
              <div class="flex items-center gap-gutter-xs text-treasure-purple-dark">
                <span class="ui-sprite ui-clock w-4 h-4" aria-hidden="true"></span>
                <span class="font-mono text-mono-sm tabular-nums">${formatTimestamp(log.timestamp)}</span>
              </div>
              <p class="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Chuỗi hiện tại: ${habit.currentStreak}/${habit.targetDays} ngày
              </p>
            </div>
          </div>
          ${reviewActions}
        </article>
      `;
    })
    .join('');
}

function renderParentManageTab() {
  const container = $('parent-habits-list');
  if (state.habits.length === 0) {
    container.innerHTML = `
      <div class="home-empty parent-habits-empty">
        <span class="ui-sprite ui-rocket w-11 h-11" aria-hidden="true"></span>
        <p class="font-title text-title-md">Chưa có nhiệm vụ nào</p>
        <p>Tạo nhiệm vụ đầu tiên cho bé bằng nút Thêm nhiệm vụ.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = state.habits.map((habit) => {
    const days = habit.currentStreak || 0;
    const progress = Math.min(100, Math.round(days / habit.targetDays * 100));
    const ready = isHabitCompleted(habit);
    const canUndo = habit.forceCompleted && days < habit.targetDays;

    return `
      <article class="parent-habit-card">
        <div class="parent-habit-heading">
          <span class="home-mission-visual" aria-hidden="true">
            ${renderHabitVisual(habit.icon, 'w-full h-full object-cover rounded-xl', 'home-mission-icon')}
          </span>
          <div class="home-mission-copy">
            <h3>
              <button type="button" class="home-mission-title parent-habit-open"
                data-action="review-habit-detail" data-habit-id="${habit.id}">${escapeHtml(habit.title)}</button>
            </h3>
            <p class="home-mission-reward">
              <span class="sprite-icon sp-chest" aria-hidden="true"></span>
              <span>Quà: ${escapeHtml(stripEmojis(habit.reward))}</span>
            </p>
          </div>
          <div class="parent-habit-actions">
            <button type="button" class="plain-control" data-action="edit-habit" data-habit-id="${habit.id}" aria-label="Sửa nhiệm vụ">
              <span class="ui-sprite ui-settings w-7 h-7" aria-hidden="true"></span>
            </button>
            <button type="button" class="plain-control" data-action="delete-habit" data-habit-id="${habit.id}" aria-label="Xóa nhiệm vụ">
              <span class="ui-sprite ui-broom w-7 h-7" aria-hidden="true"></span>
            </button>
          </div>
        </div>
        <div class="home-mission-progress">
          <span class="home-progress-track" aria-hidden="true"><span style="width: ${progress}%"></span></span>
          <span class="home-progress-number">${days}/${habit.targetDays} ngày</span>
        </div>
        ${ready ? `<div class="parent-habit-footer">
          <span class="status-ribbon status-ribbon-green">${canUndo ? 'Ba mẹ đã duyệt hoàn thành' : 'Đã hoàn thành'}</span>
          ${canUndo
            ? `<button type="button" class="parent-habit-link" data-action="undo-force-complete-habit" data-habit-id="${habit.id}">Hoàn tác duyệt</button>`
            : ''}
        </div>` : ''}
      </article>
    `;
  }).join('');
}

async function renderParentStorageTab() {
  const cutoff = Date.now() - 30 * 86400000;
  let approvedBytes = 0;
  let pendingBytes = 0;
  let totalCount = 0;
  let pendingPhotoCount = 0;
  let oldPhotoCount = 0;

  for (const log of state.logs) {
    if (!log.photoBlob) continue;
    totalCount++;
    const bytes =
      typeof log.photoBlob === 'string'
        ? Math.round((log.photoBlob.length * 3) / 4)
        : log.photoBlob.size || 0;

    if (log.status === 'pending') {
      pendingBytes += bytes;
      pendingPhotoCount++;
    } else {
      approvedBytes += bytes;
    }
    if (log.timestamp < cutoff) oldPhotoCount++;
  }

  const totalBytes = approvedBytes + pendingBytes;
  const quotaBytes = 10 * 1024 * 1024;

  $('storage-size-label').textContent = formatBytes(totalBytes);
  $('storage-approved-size').textContent = formatBytes(approvedBytes);
  $('storage-pending-size').textContent = formatBytes(pendingBytes);
  $('storage-count-label').textContent = totalCount;
  $('storage-pending-count').textContent = pendingPhotoCount;
  $('storage-old-count').textContent = oldPhotoCount;

  const approvedPct = Math.min(100, Math.round((approvedBytes / quotaBytes) * 100));
  const pendingPct = Math.min(100 - approvedPct, Math.round((pendingBytes / quotaBytes) * 100));
  $('storage-bar-approved').style.width = `${approvedBytes > 0 ? Math.max(4, approvedPct) : 0}%`;
  $('storage-bar-pending').style.width = `${pendingBytes > 0 ? Math.max(4, pendingPct) : 0}%`;
}

// ==================== LIVE CAMERA (SCREEN 8) ====================
function stopCameraStream() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((track) => track.stop());
    state.cameraStream = null;
  }
  const video = $('camera-video');
  if (video) video.srcObject = null;
}

async function openLiveCamera(habitId) {
  state.activeCaptureHabitId = habitId;
  const habit = state.habits.find((h) => h.id === habitId);
  $('camera-habit-title').textContent = habit ? habit.title : 'Chụp ảnh bằng chứng';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    triggerFileInputFallback();
    return;
  }

  $('live-camera-modal').classList.remove('hidden');
  $('camera-loading').classList.remove('hidden');
  await startCameraStream();
}

async function startCameraStream() {
  stopCameraStream();
  const video = $('camera-video');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: state.cameraFacingMode,
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    state.cameraStream = stream;
    video.srcObject = stream;
    video.style.transform = state.cameraFacingMode === 'user' ? 'scaleX(-1)' : 'none';
    video.onloadedmetadata = () => {
      video.play().catch(() => {});
      $('camera-loading').classList.add('hidden');
    };
  } catch (err) {
    $('live-camera-modal').classList.add('hidden');
    triggerFileInputFallback();
  }
}

function triggerFileInputFallback() {
  const input = $('camera-input');
  input.value = '';
  input.click();
}

function handleSnapPhoto() {
  const video = $('camera-video');
  if (!state.cameraStream || video.readyState < 2 || !video.videoWidth) {
    SoundFX.boop();
    showToast('Máy ảnh đang khởi động, bé bấm chụp lại nhé!');
    return;
  }

  SoundFX.ting();
  const isFront = state.cameraFacingMode === 'user';
  const compressedBase64 = captureVideoFrame(video, 480, 0.72, isFront);
  if (!compressedBase64 || !compressedBase64.startsWith('data:image/')) {
    SoundFX.boop();
    showToast('Chưa chụp được ảnh, bé thử lại nhé!');
    return;
  }
  stopCameraStream();
  $('live-camera-modal').classList.add('hidden');

  showPhotoPreview(compressedBase64);
}

function showPhotoPreview(base64Photo) {
  state.pendingCompressedPhoto = base64Photo;
  const habit = state.habits.find((h) => h.id === state.activeCaptureHabitId);
  $('preview-habit-title').textContent = habit ? habit.title : '';
  $('preview-image').src = base64Photo;
  $('photo-preview-modal').classList.remove('hidden');
}

// ==================== KID ACTIONS ====================
async function handleCompleteHabitClick(habitId, btnEl = null) {
  SoundFX.ting();
  if (btnEl) {
    const rect = btnEl.getBoundingClientRect();
    spawnStars(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }
  const habit = state.habits.find((h) => h.id === habitId);
  if (!habit) return;

  if (habit.requirePhoto) {
    await openLiveCamera(habitId);
  } else {
    await createPendingLog(habitId, null);
  }
}

async function handleCameraFileSelected(event) {
  const file = event.target.files && event.target.files[0];
  if (!file || !state.activeCaptureHabitId) return;

  try {
    const compressedBase64 = await compressImage(file, 480, 0.65);
    showPhotoPreview(compressedBase64);
  } catch (err) {
    SoundFX.boop();
    showToast('Không thể đọc ảnh, bé thử chụp lại nhé!');
  }
}

async function createPendingLog(habitId, photoBase64) {
  const now = Date.now();
  const log = {
    id: `log_${now}_${Math.random().toString(36).slice(2, 6)}`,
    habitId,
    dateString: getDateString(new Date(now)),
    timestamp: now,
    photoBlob: photoBase64 || null,
    status: 'pending',
    parentNote: '',
  };

  try {
    await HabitDB.saveLog(log);
    // Keep local state immediately in sync before full refresh
    state.logs.unshift(log);
    SoundFX.success();
    fireConfetti(false);
    showToast('Đã gửi ảnh cho ba mẹ duyệt!');
    await refreshData();
  } catch (err) {
    console.error('Failed to save check-in log:', err);
    SoundFX.boop();
    showToast('Lỗi lưu ảnh, bé thử gửi lại nhé!');
  }
}

async function createApprovedLogDirectly(habitId, photoBase64) {
  const now = Date.now();
  const log = {
    id: `log_${now}_${Math.random().toString(36).slice(2, 6)}`,
    habitId,
    dateString: getDateString(new Date(now)),
    timestamp: now,
    photoBlob: photoBase64 || null,
    status: 'approved',
    parentNote: 'Ba mẹ duyệt nhanh',
  };

  try {
    await HabitDB.saveLog(log);
    const habit = state.habits.find((h) => h.id === habitId);
    let reachedTarget = false;
    if (habit) {
      habit.currentStreak = Math.min(habit.targetDays, (habit.currentStreak || 0) + 1);
      reachedTarget = habit.currentStreak >= habit.targetDays;
      await HabitDB.saveHabit(habit);
    }
    SoundFX.success();
    fireConfetti(reachedTarget);
    showToast(
      reachedTarget
        ? 'Ba mẹ đã duyệt nhanh! Nhiệm vụ đã chuyển sang Thành tích.'
        : 'Ba mẹ đã duyệt nhanh! Chuỗi của bé tăng +1'
    );
    await refreshData();
  } catch (err) {
    console.error('Failed to quick-approve log:', err);
    SoundFX.boop();
    showToast('Lỗi lưu duyệt nhanh, ba mẹ thử lại nhé!');
  }
}

// ==================== SCREEN 7: CHÚC MỪNG SIÊU NHÂN! ====================
function openTreasurePreview({ title, reward, days, progress, complete }) {
  const completed = complete === 'true';
  $('treasure-habit-name').textContent = title;
  $('treasure-banner-desc').textContent = completed ? 'Nhiệm vụ đã hoàn thành!' : 'Cùng bé chinh phục kho báu!';
  $('treasure-days-stat').textContent = `${progress}/${days}`;
  $('treasure-reward-text').textContent = reward;
  $('treasure-modal').classList.remove('hidden');
  if (completed) {
    SoundFX.fanfare();
    fireConfetti(true);
  } else {
    SoundFX.ting();
  }
}

// ==================== PARENTAL GATE & PARENT ACTIONS ====================
function openParentalGate(onSuccess = null) {
  SoundFX.ting();
  const isMultiply = Math.random() > 0.4;
  let a, b, question, answer;
  if (isMultiply) {
    a = Math.floor(Math.random() * 6) + 4;
    b = Math.floor(Math.random() * 6) + 4;
    question = `${a} × ${b} = ?`;
    answer = a * b;
  } else {
    a = Math.floor(Math.random() * 25) + 12;
    b = Math.floor(Math.random() * 25) + 12;
    question = `${a} + ${b} = ?`;
    answer = a + b;
  }

  state.gateExpectedAnswer = answer;
  state.gateOnSuccess = typeof onSuccess === 'function' ? onSuccess : null;
  $('gate-math-question').textContent = question;
  $('gate-answer-input').value = '';
  $('gate-error').classList.add('hidden');
  $('parent-gate-modal').classList.remove('hidden');
  setTimeout(() => $('gate-answer-input').focus(), 100);
}

async function verifyParentalGate() {
  const val = parseInt($('gate-answer-input').value, 10);
  if (val === state.gateExpectedAnswer) {
    SoundFX.ting();
    $('parent-gate-modal').classList.add('hidden');
    const customCallback = state.gateOnSuccess;
    state.gateOnSuccess = null;
    if (customCallback) {
      await customCallback();
      return;
    }
    state.mode = 'parent';
    state.parentTab = 'review';
    refreshData();
  } else {
    SoundFX.boop();
    $('gate-error').classList.remove('hidden');
    $('gate-answer-input').focus();
  }
}

async function handleApproveLog(logId) {
  const log = state.logs.find((l) => l.id === logId);
  if (!log || log.status !== 'pending') return;

  log.status = 'approved';
  await HabitDB.saveLog(log);

  const habit = state.habits.find((h) => h.id === log.habitId);
  if (habit) {
    habit.currentStreak = Math.min(habit.targetDays, (habit.currentStreak || 0) + 1);
    await HabitDB.saveHabit(habit);
  }

  SoundFX.success();
  showToast('Đã duyệt! Chuỗi của bé tăng +1');
  await refreshData();
}

async function handleRejectLog(logId) {
  const log = state.logs.find((l) => l.id === logId);
  if (!log || log.status !== 'pending') return;

  log.status = 'rejected';
  await HabitDB.saveLog(log);

  SoundFX.boop();
  showToast('Đã yêu cầu bé làm lại');
  await refreshData();
}

// ==================== HABIT FORM & DELETE ====================
function renderRequirePhotoSwitch() {
  const sw = $('habit-require-photo-switch');
  sw.setAttribute('aria-checked', String(state.formRequirePhoto));
  sw.className = state.formRequirePhoto
    ? 'w-12 h-7 rounded-full bg-quest-green p-1 flex items-center justify-end shrink-0 transition-colors'
    : 'w-12 h-7 rounded-full bg-light-surface-dim p-1 flex items-center justify-start shrink-0 transition-colors';
}

function renderHabitFormPickers() {
  $('icon-picker-grid').innerHTML = ICONS.map(
    (icon) => `
    <button
      type="button"
      data-pick-icon="${icon}"
      aria-label="${icon}"
      aria-pressed="${state.formIcon === icon}"
      class="counter-pill habit-icon-option"
    >
      ${renderHabitVisual(icon, 'w-full h-full object-cover', 'w-9 h-9')}
    </button>
  `
  ).join('');

  $('target-days-picker').innerHTML = TARGET_DAYS_OPTIONS.map(
    (days) => `
    <button
      type="button"
      data-pick-days="${days}"
      class="px-3.5 py-2 rounded-full font-label text-label-md tabular-nums whitespace-nowrap transition ${
        state.formTargetDays === days
          ? 'bg-treasure-purple-dark text-white shadow-sm'
          : 'bg-light-surface-container text-light-on-surface border border-light-outline-variant'
      }"
    >
      ${days} ngày
    </button>
  `
  ).join('');

  renderRequirePhotoSwitch();
}

function openHabitFormModal(habit = null) {
  SoundFX.ting();
  if (habit) {
    $('habit-form-title').textContent = 'Chỉnh sửa nhiệm vụ';
    $('habit-id-input').value = habit.id;
    $('habit-title-input').value = habit.title;
    $('habit-reward-input').value = habit.reward;
    state.formRequirePhoto = habit.requirePhoto;
    state.formIcon = habit.icon;
    state.formTargetDays = habit.targetDays;
  } else {
    $('habit-form-title').textContent = 'Thêm nhiệm vụ mới';
    $('habit-id-input').value = '';
    $('habit-title-input').value = '';
    $('habit-reward-input').value = '';
    state.formRequirePhoto = true;
    state.formIcon = ICONS[0];
    state.formTargetDays = 7;
  }
  renderHabitFormPickers();
  const formScreen = $('habit-form-modal');
  formScreen.classList.remove('hidden');
  formScreen.scrollTop = 0;
}

async function handleHabitFormSubmit(event) {
  event.preventDefault();
  const id = $('habit-id-input').value;
  const title = $('habit-title-input').value.trim();
  const reward = $('habit-reward-input').value.trim();
  const requirePhoto = state.formRequirePhoto;

  if (!title || !reward) return;

  if (id) {
    const existing = state.habits.find((h) => h.id === id);
    if (existing) {
      existing.title = title;
      existing.icon = state.formIcon;
      existing.targetDays = state.formTargetDays;
      existing.reward = reward;
      existing.requirePhoto = requirePhoto;
      await HabitDB.saveHabit(existing);
    }
    showToast('Đã cập nhật nhiệm vụ!');
  } else {
    const now = Date.now();
    await HabitDB.saveHabit({
      id: `habit_${now}`,
      title,
      icon: state.formIcon,
      targetDays: state.formTargetDays,
      reward,
      requirePhoto,
      currentStreak: 0,
      createdAt: now,
    });
    showToast('Đã thêm nhiệm vụ mới!');
  }

  SoundFX.success();
  $('habit-form-modal').classList.add('hidden');
  await refreshData();
}

function handleDeleteHabit(habitId) {
  const habit = state.habits.find((h) => h.id === habitId);
  if (!habit) return;
  SoundFX.ting();
  state.pendingDeleteHabitId = habitId;
  $('delete-habit-preview').innerHTML = `
    <div class="w-8 h-8 rounded overflow-hidden shrink-0 flex items-center justify-center">
      ${renderHabitVisual(habit.icon, 'w-full h-full object-cover', 'w-7 h-7')}
    </div>
    <span>${escapeHtml(habit.title)}</span>
  `;
  $('delete-confirm-modal').classList.remove('hidden');
}

async function confirmDeleteHabit() {
  if (!state.pendingDeleteHabitId) return;
  const habitId = state.pendingDeleteHabitId;
  state.pendingDeleteHabitId = null;
  $('delete-confirm-modal').classList.add('hidden');

  await HabitDB.deleteHabit(habitId);
  SoundFX.boop();
  showToast('Đã xóa nhiệm vụ!');
  await refreshData();
}

// ==================== EVENT LISTENERS ====================
function bindEvents() {
  $('camera-input').addEventListener('change', handleCameraFileSelected);

  // Kid Home Mission List
  $('kid-habits-list').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'complete-habit') handleCompleteHabitClick(button.dataset.habitId, button);
    if (button.dataset.action === 'view-trophy-detail') openTrophyDetailModal(button.dataset.habitId);
  });

  $('trophy-completed-list').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const { action, habitId, rewardId } = button.dataset;
    if (action === 'view-trophy-detail') openTrophyDetailModal(habitId, rewardId);
  });

  // Journey Detail Screen (Screen 3)
  $('close-trophy-detail-btn').addEventListener('click', () => $('trophy-detail-modal').classList.add('hidden'));
  $('trophy-detail-timeline').addEventListener('click', async (e) => {
    const zoomImg = e.target.closest('img[data-action="zoom-photo"]');
    if (zoomImg) {
      $('lightbox-img').src = zoomImg.src;
      $('lightbox-caption').textContent = zoomImg.dataset.caption || '';
      $('lightbox-modal').classList.remove('hidden');
      return;
    }
    const actionBtn = e.target.closest('button[data-action]');
    if (actionBtn) {
      const action = actionBtn.dataset.action;
      const habitId = actionBtn.dataset.habitId;
      if (action === 'close-detail-modal') {
        SoundFX.ting();
        $('trophy-detail-modal').classList.add('hidden');
        return;
      }
      if (action === 'quick-approve-log') {
        const logId = actionBtn.dataset.logId;
        const alreadyParent = actionBtn.dataset.parentMode === '1' || state.mode === 'parent';
        const doApprove = async () => {
          await handleApproveLog(logId);
          if (habitId) openTrophyDetailModal(habitId, '', { parentReviewMode: alreadyParent });
        };
        if (alreadyParent) {
          await doApprove();
        } else {
          openParentalGate(doApprove);
        }
        return;
      }
      if (action === 'quick-reject-log') {
        const logId = actionBtn.dataset.logId;
        const alreadyParent = actionBtn.dataset.parentMode === '1' || state.mode === 'parent';
        const doReject = async () => {
          await handleRejectLog(logId);
          if (habitId) openTrophyDetailModal(habitId, '', { parentReviewMode: alreadyParent });
        };
        if (alreadyParent) {
          await doReject();
        } else {
          openParentalGate(doReject);
        }
        return;
      }
      if (action === 'confirm-force-complete') {
        const habit = state.habits.find((h) => h.id === habitId);
        if (!habit) return;
        habit.forceCompleted = true;
        await HabitDB.saveHabit(habit);
        $('trophy-detail-modal').classList.add('hidden');
        SoundFX.success();
        showToast(`Đã đánh dấu hoàn thành (${habit.currentStreak}/${habit.targetDays})! Nhiệm vụ đã chuyển sang Thành tích.`);
        await refreshData();
        return;
      }
      if (action === 'confirm-undo-force-complete') {
        const habit = state.habits.find((h) => h.id === habitId);
        if (!habit) return;
        habit.forceCompleted = false;
        await HabitDB.saveHabit(habit);
        $('trophy-detail-modal').classList.add('hidden');
        SoundFX.ting();
        showToast('Đã hoàn tác duyệt hoàn thành sớm.');
        await refreshData();
        return;
      }
    }
    const rewardCard = e.target.closest('[data-action="preview-treasure-reward"]');
    if (rewardCard) openTreasurePreview(rewardCard.dataset);
  });

  // Live Camera Modal (Screen 8)
  $('close-camera-btn').addEventListener('click', () => {
    stopCameraStream();
    $('live-camera-modal').classList.add('hidden');
  });
  $('flip-camera-btn').addEventListener('click', async () => {
    SoundFX.ting();
    state.cameraFacingMode = state.cameraFacingMode === 'user' ? 'environment' : 'user';
    $('camera-loading').classList.remove('hidden');
    await startCameraStream();
  });
  $('snap-photo-btn').addEventListener('click', handleSnapPhoto);

  // Photo Preview Modal
  $('close-preview-back-btn').addEventListener('click', () => {
    $('photo-preview-modal').classList.add('hidden');
    state.pendingCompressedPhoto = null;
    state.activeCaptureHabitId = null;
  });
  $('cancel-photo-btn').addEventListener('click', () => {
    $('photo-preview-modal').classList.add('hidden');
    state.pendingCompressedPhoto = null;
    if (state.activeCaptureHabitId) openLiveCamera(state.activeCaptureHabitId);
  });
  $('submit-photo-btn').addEventListener('click', async () => {
    const btn = $('submit-photo-btn');
    if (btn.disabled) return;
    if (!state.activeCaptureHabitId || !state.pendingCompressedPhoto) {
      SoundFX.boop();
      showToast('Chưa có ảnh để gửi, bé chụp lại nhé!');
      return;
    }
    btn.disabled = true;
    const habitId = state.activeCaptureHabitId;
    const photo = state.pendingCompressedPhoto;
    $('photo-preview-modal').classList.add('hidden');
    state.activeCaptureHabitId = null;
    state.pendingCompressedPhoto = null;
    try {
      await createPendingLog(habitId, photo);
    } finally {
      btn.disabled = false;
    }
  });

  $('quick-approve-photo-btn').addEventListener('click', () => {
    if (!state.activeCaptureHabitId || !state.pendingCompressedPhoto) {
      SoundFX.boop();
      showToast('Chưa có ảnh để duyệt, bé chụp lại nhé!');
      return;
    }
    const habitId = state.activeCaptureHabitId;
    const photo = state.pendingCompressedPhoto;
    openParentalGate(async () => {
      $('photo-preview-modal').classList.add('hidden');
      state.activeCaptureHabitId = null;
      state.pendingCompressedPhoto = null;
      await createApprovedLogDirectly(habitId, photo);
    });
  });

  // Treasure Celebration Screen (Screen 7)
  $('close-treasure-back-btn').addEventListener('click', () => {
    $('treasure-modal').classList.add('hidden');
  });
  if ($('treasure-chest-stage')) {
    $('treasure-chest-stage').addEventListener('click', (e) => {
      SoundFX.ting();
      const rect = e.currentTarget.getBoundingClientRect();
      spawnStars(rect.left + rect.width / 2, rect.top + rect.height / 2);
      fireConfetti(false);
    });
  }

  // Top Segmented Tabs & Top Settings Gear (Removed bottom footer & Phần Thưởng tab)
  const goKidTab = (tab) => {
    SoundFX.ting();
    state.kidTab = tab;
    renderKidView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('top-tab-home').addEventListener('click', () => goKidTab('home'));
  $('top-tab-trophy').addEventListener('click', () => goKidTab('trophy'));
  $('top-settings-gear-btn').addEventListener('click', openParentalGate);

  // Parental Gate
  const closeParentalGate = () => {
    state.gateOnSuccess = null;
    $('parent-gate-modal').classList.add('hidden');
  };
  $('gate-cancel-btn').addEventListener('click', closeParentalGate);
  $('gate-close-x-btn').addEventListener('click', closeParentalGate);
  $('gate-submit-btn').addEventListener('click', verifyParentalGate);
  $('gate-answer-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') verifyParentalGate();
  });

  // Parent Mode Navigation (Screens 4, 5, 6)
  $('exit-parent-btn').addEventListener('click', () => {
    SoundFX.ting();
    state.mode = 'kid';
    renderAll();
  });
  $('tab-review-btn').addEventListener('click', () => {
    SoundFX.ting();
    state.parentTab = 'review';
    renderParentView();
  });
  $('tab-manage-btn').addEventListener('click', () => {
    SoundFX.ting();
    state.parentTab = 'manage';
    renderParentView();
  });
  $('tab-storage-btn').addEventListener('click', () => {
    SoundFX.ting();
    state.parentTab = 'storage';
    renderParentView();
  });

  $('parent-logs-list').addEventListener('click', (e) => {
    const zoomImg = e.target.closest('img[data-action="zoom-photo"]');
    if (zoomImg) {
      $('lightbox-img').src = zoomImg.src;
      $('lightbox-caption').textContent = zoomImg.dataset.caption || '';
      $('lightbox-modal').classList.remove('hidden');
      return;
    }
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'approve-log') handleApproveLog(btn.dataset.logId);
    if (btn.dataset.action === 'reject-log') handleRejectLog(btn.dataset.logId);
  });

  // Lightbox
  $('close-lightbox-btn').addEventListener('click', () => $('lightbox-modal').classList.add('hidden'));
  $('lightbox-modal').addEventListener('click', (e) => {
    if (e.target === $('lightbox-modal')) $('lightbox-modal').classList.add('hidden');
  });

  // Parent Manage Habits
  $('open-add-habit-btn').addEventListener('click', () => openHabitFormModal(null));
  $('close-habit-form-btn').addEventListener('click', () => $('habit-form-modal').classList.add('hidden'));
  $('habit-form-modal').addEventListener('click', (e) => {
    if (e.target === $('habit-form-modal')) $('habit-form-modal').classList.add('hidden');
  });
  $('habit-require-photo-switch').addEventListener('click', () => {
    SoundFX.ting();
    state.formRequirePhoto = !state.formRequirePhoto;
    renderRequirePhotoSwitch();
  });
  $('habit-form').addEventListener('submit', handleHabitFormSubmit);

  $('icon-picker-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pick-icon]');
    if (!btn) return;
    state.formIcon = btn.dataset.pickIcon;
    renderHabitFormPickers();
  });

  $('target-days-picker').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pick-days]');
    if (!btn) return;
    state.formTargetDays = parseInt(btn.dataset.pickDays, 10);
    renderHabitFormPickers();
  });

  $('parent-habits-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const habitId = btn.dataset.habitId;
    if (btn.dataset.action === 'edit-habit') {
      openHabitFormModal(state.habits.find((h) => h.id === habitId));
    }
    if (btn.dataset.action === 'delete-habit') {
      handleDeleteHabit(habitId);
    }
    if (btn.dataset.action === 'review-habit-detail') {
      openTrophyDetailModal(habitId, '', { parentReviewMode: true });
    }
    if (btn.dataset.action === 'undo-force-complete-habit') {
      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return;
      habit.forceCompleted = false;
      await HabitDB.saveHabit(habit);
      SoundFX.ting();
      showToast('Đã hoàn tác duyệt hoàn thành sớm.');
      await refreshData();
    }
  });

  // Delete Confirmation Modal
  const closeDeleteModal = () => {
    state.pendingDeleteHabitId = null;
    $('delete-confirm-modal').classList.add('hidden');
  };
  $('delete-cancel-btn').addEventListener('click', closeDeleteModal);
  $('delete-confirm-modal').addEventListener('click', (e) => {
    if (e.target === $('delete-confirm-modal')) closeDeleteModal();
  });
  $('delete-confirm-btn').addEventListener('click', confirmDeleteHabit);

  // Storage Cleanup (Screen 6)
  $('cleanup-old-photos-btn').addEventListener('click', async () => {
    const count = await HabitDB.deleteOldPhotos(30);
    SoundFX.ting();
    showToast(count > 0 ? `Đã xóa ${count} ảnh cũ hơn 30 ngày!` : 'Không có ảnh nào cũ hơn 30 ngày.');
    if (count > 0) await refreshData();
  });

  $('cleanup-approved-photos-btn').addEventListener('click', async () => {
    let cleared = 0;
    for (const log of state.logs) {
      if (log.status === 'approved' && log.photoBlob) {
        log.photoBlob = null;
        await HabitDB.saveLog(log);
        cleared++;
      }
    }
    SoundFX.ting();
    showToast(cleared > 0 ? `Đã giải phóng ${cleared} ảnh đã duyệt!` : 'Không có ảnh đã duyệt nào để xóa.');
    if (cleared > 0) await refreshData();
  });
}

// ==================== INITIAL FULLSCREEN LOADING & BOOTSTRAP ====================
async function loadStartupAssets() {
  const windowLoad = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));

  const images = STARTUP_IMAGES.map(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
  });

  await Promise.all([windowLoad, ...images]);
  const styles = [...document.querySelectorAll('link[data-startup-resource]')];
  if (startupFailure || styles.some((link) => !link.sheet || link.media !== 'all')) {
    throw new Error('Startup style sheets or scripts failed to load');
  }

  const sample = 'Bé Chăm Ngoan · nhiệm vụ và phần thưởng';
  const fonts = document.fonts
    ? [
        ...[700, 800].map((weight) => document.fonts.load(`${weight} 16px "Baloo 2"`, sample)),
        ...[600, 700, 800].map((weight) => document.fonts.load(`${weight} 16px Nunito`, sample)),
        document.fonts.load('700 16px "JetBrains Mono"', '0123456789'),
      ]
    : [];

  await Promise.all(fonts);
}

// ==================== PWA SERVICE WORKER ====================
function initPwaSupport() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker registration skipped:', err);
      });
    });
  }

  window.addEventListener('appinstalled', () => {
    SoundFX.success();
    showToast('Đã lưu Bé Chăm Ngoan ra màn hình chính!');
  });
}

(async function initApp() {
  try {
    if (typeof HabitDB === 'undefined' || typeof SoundFX === 'undefined' || typeof window.confetti !== 'function') {
      throw new Error('Startup scripts failed to load');
    }
    bindEvents();
    initPwaSupport();
    await Promise.all([
      loadStartupAssets(),
      HabitDB.init().then(() => refreshData()),
    ]);

    const root = $('app-root');
    root.hidden = false;
    root.inert = false;
    $('app-loading-screen').remove();
  } catch (error) {
    console.error('Không thể mở Bé Chăm Ngoan:', error);
    showStartupFailure();
  } finally {
    clearTimeout(slowStartup);
  }
})();
