// app.js - 75 Days Challenge Tracker Logic Engine

// ==========================================================================
// Motivational Quotes Database
// ==========================================================================
const MOTIVATIONAL_QUOTES = [
  "Discipline is choosing between what you want now and what you want most.",
  "The pain of discipline is nothing like the pain of disappointment.",
  "Success isn't always about greatness. It's about consistency.",
  "You don't have to be extreme, just consistent.",
  "Your mind will give up a thousand times before your body does. Keep going.",
  "Discipline is the bridge between goals and accomplishment.",
  "If it doesn't challenge you, it doesn't change you.",
  "You are what you repeatedly do. Excellence, then, is not an act, but a habit.",
  "Energy and persistence conquer all things.",
  "It never gets easier, you just get stronger.",
  "He who has a why to live can bear almost any how.",
  "The only bad workout is the one that didn't happen.",
  "When you feel like quitting, think about why you started.",
  "Success is the sum of small efforts, repeated day in and day out.",
  "Do something today that your future self will thank you for.",
  "Forge your mind, and your body will follow.",
  "Be stronger than your excuses.",
  "Discipline beats talent when talent doesn't practice discipline.",
  "Comfort is the enemy of progress.",
  "The secret of your future is hidden in your daily routine."
];

// ==========================================================================
// Default Habit Presets (Official 75 Hard rules)
// ==========================================================================
const DEFAULT_HABITS = [
  { id: 'workout1', name: '45 Min Workout 1 (Outdoors)', icon: '🏃‍♂️' },
  { id: 'workout2', name: '45 Min Workout 2', icon: '💪' },
  { id: 'diet', name: 'Stick to clean diet (No cheats/alcohol)', icon: '🥗' },
  { id: 'water', name: 'Drink 4 Liters of Water', icon: '💧' },
  { id: 'read', name: 'Read 10 pages (Non-fiction)', icon: '📚' }
];

// ==========================================================================
// Application State Management
// ==========================================================================
let state = {
  theme: 'dark',
  mode: 'strict', // 'strict' | 'flexible'
  startDate: '', // YYYY-MM-DD
  habits: [...DEFAULT_HABITS],
  days: {}, // { 1: { status: 'active'|'success'|'fail'|'future', checklist: { habitId: bool } } }
  activeDay: 1 // The day currently viewed in the checklist card
};

const STORAGE_KEY = '75days_tracker_state_v1';

// Load state from local storage or initialize new state
function loadState() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) {
    try {
      const parsed = JSON.parse(data);
      state = { ...state, ...parsed };
      
      // Ensure days structure is fully populated if habits changed
      validateDaysStructure();
      return;
    } catch (e) {
      console.error("Error parsing stored state, resetting...", e);
    }
  }
  
  initializeNewChallenge();
}

// Reset state and initialize for a new challenge
function initializeNewChallenge(customStartDate = null) {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  
  state.theme = state.theme || 'dark';
  state.mode = state.mode || 'strict';
  state.startDate = customStartDate || `${yyyy}-${mm}-${dd}`;
  state.habits = state.habits.length > 0 ? state.habits : [...DEFAULT_HABITS];
  state.activeDay = 1;
  state.days = {};
  
  for (let i = 1; i <= 75; i++) {
    state.days[i] = {
      status: i === 1 ? 'active' : 'future',
      checklist: {}
    };
    state.habits.forEach(h => {
      state.days[i].checklist[h.id] = false;
    });
  }
  
  updateDaysAvailability();
  saveState();
}

// Make sure state.days maps to state.habits (handles addition/removal of habits)
function validateDaysStructure() {
  for (let i = 1; i <= 75; i++) {
    if (!state.days[i]) {
      state.days[i] = { status: 'future', checklist: {} };
    }
    if (!state.days[i].checklist) {
      state.days[i].checklist = {};
    }
    
    // Add missing habits
    state.habits.forEach(h => {
      if (state.days[i].checklist[h.id] === undefined) {
        state.days[i].checklist[h.id] = false;
      }
    });
    
    // Clean up deleted habits
    const currentHabitIds = state.habits.map(h => h.id);
    Object.keys(state.days[i].checklist).forEach(hid => {
      if (!currentHabitIds.includes(hid)) {
        delete state.days[i].checklist[hid];
      }
    });
  }
  updateDaysAvailability();
}

// Sync state to local storage
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ==========================================================================
// Date & Status Helpers
// ==========================================================================

// Parse input date YYYY-MM-DD as local date object
function parseLocalDate(dateStr) {
  const parts = dateStr.split('-');
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

// Get the date object for Day X
function getDateForDay(dayNum) {
  if (!state.startDate) return new Date();
  const start = parseLocalDate(state.startDate);
  start.setDate(start.getDate() + (dayNum - 1));
  return start;
}

// Format date into human-readable format
function formatLongDate(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// Update the 'future', 'active' states based on the start date and today's date
function updateDaysAvailability() {
  if (!state.startDate) return;
  
  const start = parseLocalDate(state.startDate);
  const today = new Date();
  today.setHours(0,0,0,0);
  
  for (let i = 1; i <= 75; i++) {
    const dayDate = getDateForDay(i);
    dayDate.setHours(0,0,0,0);
    
    const diffTime = dayDate - today;
    
    if (diffTime > 0) {
      // In the future relative to today
      state.days[i].status = 'future';
    } else {
      // It is today or in the past. Preserve success/fail, and transition 'future' to 'active'
      if (state.days[i].status === 'future') {
        state.days[i].status = 'active';
      }
    }
  }
}

// ==========================================================================
// Calculations (Streak, Progress)
// ==========================================================================
function calculateMetrics() {
  let succeeded = 0;
  let failed = 0;
  let streak = 0;
  let currentStreakBroken = false;
  
  const today = new Date();
  today.setHours(0,0,0,0);
  
  for (let i = 1; i <= 75; i++) {
    const status = state.days[i].status;
    const dayDate = getDateForDay(i);
    dayDate.setHours(0,0,0,0);
    
    if (status === 'success') {
      succeeded++;
      if (!currentStreakBroken) {
        streak++;
      }
    } else if (status === 'fail') {
      failed++;
      currentStreakBroken = true;
      streak = 0; // Streak breaks on failure
    } else if (status === 'active') {
      // Incomplete day
      if (dayDate < today) {
        // A past day left incomplete is technically a fail in strict mode calculations
        if (state.mode === 'strict') {
          currentStreakBroken = true;
          streak = 0;
        } else {
          currentStreakBroken = true;
        }
      }
    }
  }
  
  return {
    succeeded,
    failed,
    remaining: Math.max(0, 75 - succeeded),
    percent: Math.min(100, Math.round((succeeded / 75) * 100)),
    streak
  };
}

// ==========================================================================
// DOM Elements Cache
// ==========================================================================
let els = {};

function cacheDOMElements() {
  els = {
    themeToggle: document.getElementById('themeToggle'),
    settingsBtn: document.getElementById('settingsBtn'),
    progressCard: document.getElementById('progressCard'),
    progressPercent: document.getElementById('progressPercent'),
    daysCompletedLabel: document.getElementById('daysCompletedLabel'),
    streak: document.getElementById('streak'),
    completed: document.getElementById('completed'),
    remaining: document.getElementById('remaining'),
    dayTitle: document.getElementById('dayTitle'),
    dayDate: document.getElementById('dayDate'),
    dayStatusBadge: document.getElementById('dayStatusBadge'),
    prevDayBtn: document.getElementById('prevDayBtn'),
    nextDayBtn: document.getElementById('nextDayBtn'),
    quoteText: document.getElementById('quoteText'),
    checklistCount: document.getElementById('checklistCount'),
    habitList: document.getElementById('habitList'),
    markFailedBtn: document.getElementById('markFailedBtn'),
    dayGrid: document.getElementById('dayGrid'),
    footerResetBtn: document.getElementById('footerResetBtn'),
    
    // Settings Modal
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    modeStrict: document.getElementById('modeStrict'),
    modeFlexible: document.getElementById('modeFlexible'),
    startDateInput: document.getElementById('startDateInput'),
    settingsHabitList: document.getElementById('settingsHabitList'),
    addHabitBtn: document.getElementById('addHabitBtn'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    
    // Add Habit Modal
    addHabitModal: document.getElementById('addHabitModal'),
    closeAddHabitBtn: document.getElementById('closeAddHabitBtn'),
    newHabitName: document.getElementById('newHabitName'),
    newHabitIcon: document.getElementById('newHabitIcon'),
    submitAddHabitBtn: document.getElementById('submitAddHabitBtn'),
    
    // Confirm Dialog
    confirmModal: document.getElementById('confirmModal'),
    closeConfirmBtn: document.getElementById('closeConfirmBtn'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmMessage: document.getElementById('confirmMessage'),
    cancelConfirmBtn: document.getElementById('cancelConfirmBtn'),
    okConfirmBtn: document.getElementById('okConfirmBtn')
  };
}

// ==========================================================================
// Rendering Functions
// ==========================================================================

// Render the Stats Dashboard
function renderStats() {
  const metrics = calculateMetrics();
  
  // Progress Ring Animation
  els.progressPercent.textContent = `${metrics.percent}%`;
  els.daysCompletedLabel.textContent = metrics.succeeded;
  
  const circle = document.querySelector('.progress-ring-fg');
  if (circle) {
    const radius = circle.r.baseVal.value;
    const circumference = 2 * Math.PI * radius; // 339.292
    const offset = circumference - (metrics.percent / 100) * circumference;
    circle.style.strokeDashoffset = offset;
  }
  
  els.streak.textContent = metrics.streak;
  els.completed.textContent = metrics.succeeded;
  els.remaining.textContent = metrics.remaining;
}

// Render Daily Habit Checklist
function renderChecklist() {
  const dayNum = state.activeDay;
  const dayData = state.days[dayNum];
  const dayDateObj = getDateForDay(dayNum);
  
  els.dayTitle.textContent = `Day ${dayNum}`;
  els.dayDate.textContent = formatLongDate(dayDateObj);
  
  // Set Quote
  els.quoteText.textContent = `"${MOTIVATIONAL_QUOTES[(dayNum - 1) % MOTIVATIONAL_QUOTES.length]}"`;
  
  // Badge display
  els.dayStatusBadge.className = 'badge';
  if (dayData.status === 'success') {
    els.dayStatusBadge.classList.add('success');
    els.dayStatusBadge.textContent = 'Success';
  } else if (dayData.status === 'fail') {
    els.dayStatusBadge.classList.add('failed');
    els.dayStatusBadge.textContent = 'Failed';
  } else if (dayData.status === 'active') {
    els.dayStatusBadge.classList.add('active');
    els.dayStatusBadge.textContent = 'Active';
  } else {
    els.dayStatusBadge.classList.add('locked');
    els.dayStatusBadge.textContent = 'Locked';
  }
  
  // Render Habits Checklist
  els.habitList.innerHTML = '';
  let doneCount = 0;
  const habitsCount = state.habits.length;
  
  state.habits.forEach(habit => {
    const isCompleted = dayData.checklist[habit.id] || false;
    if (isCompleted) doneCount++;
    
    const li = document.createElement('li');
    li.className = `habit-item ${isCompleted ? 'completed' : ''}`;
    if (dayData.status === 'future') {
      li.classList.add('disabled');
    }
    
    li.innerHTML = `
      <div class="checkbox-custom">✓</div>
      <span class="habit-icon">${habit.icon}</span>
      <span class="habit-name">${habit.name}</span>
    `;
    
    // Toggle check on click
    if (dayData.status !== 'future') {
      li.addEventListener('click', () => {
        toggleHabitCheck(dayNum, habit.id);
      });
    }
    
    els.habitList.appendChild(li);
  });
  
  els.checklistCount.textContent = `${doneCount}/${habitsCount} Done`;
  
  // Render Failure Button behavior
  if (dayData.status === 'future') {
    els.markFailedBtn.style.display = 'none';
  } else {
    els.markFailedBtn.style.display = 'flex';
    if (dayData.status === 'fail') {
      els.markFailedBtn.className = 'btn btn-secondary w-full';
      els.markFailedBtn.innerHTML = `<span class="btn-icon">✓</span> Restore Day`;
    } else {
      els.markFailedBtn.className = 'btn btn-danger w-full';
      els.markFailedBtn.innerHTML = `<span class="btn-icon">✗</span> Mark Day as Failed`;
    }
  }
  
  // Navigation bounds
  els.prevDayBtn.disabled = dayNum <= 1;
  els.nextDayBtn.disabled = dayNum >= 75;
}

// Render the 75-Day grid
function renderGrid() {
  els.dayGrid.innerHTML = '';
  
  const today = new Date();
  today.setHours(0,0,0,0);
  
  for (let i = 1; i <= 75; i++) {
    const dayData = state.days[i];
    const dayDate = getDateForDay(i);
    dayDate.setHours(0,0,0,0);
    
    const box = document.createElement('button');
    box.className = `day-box`;
    
    // Set appropriate classes based on status
    if (dayData.status === 'success') {
      box.classList.add('state-success');
    } else if (dayData.status === 'fail') {
      box.classList.add('state-fail');
    } else if (dayData.status === 'active') {
      box.classList.add('state-active');
    } else {
      box.classList.add('state-future');
    }
    
    // Highlight currently viewed day in tracker card
    if (state.activeDay === i) {
      box.classList.add('viewing');
    }
    
    // Content
    let indicatorText = 'Locked';
    if (dayData.status === 'success') indicatorText = 'Done';
    else if (dayData.status === 'fail') indicatorText = 'Fail';
    else if (dayData.status === 'active') indicatorText = 'Active';
    
    box.innerHTML = `
      <span class="day-number">${i}</span>
      <span class="day-status-indicator">${indicatorText}</span>
    `;
    
    // Add Click listener to switch active day
    box.addEventListener('click', () => {
      selectDay(i);
    });
    
    els.dayGrid.appendChild(box);
  }
}

// ==========================================================================
// Interaction Handlers
// ==========================================================================

// Switch checked state of a habit
function toggleHabitCheck(dayNum, habitId) {
  const dayData = state.days[dayNum];
  
  // Toggle the checklist item
  dayData.checklist[habitId] = !dayData.checklist[habitId];
  
  // Recalculate status of this day
  const allDone = state.habits.every(h => dayData.checklist[h.id] === true);
  
  if (allDone) {
    dayData.status = 'success';
    createCelebrationEffect();
  } else {
    // If it was success, it becomes active again. If it was fail, it stays fail unless failed is manually cleared.
    if (dayData.status === 'success') {
      dayData.status = 'active';
    }
  }
  
  saveState();
  renderStats();
  renderChecklist();
  renderGrid();
}

// Select active day to display in card
function selectDay(dayNum) {
  state.activeDay = dayNum;
  saveState();
  renderChecklist();
  
  // Update grid viewing highlight
  const boxes = els.dayGrid.querySelectorAll('.day-box');
  boxes.forEach((box, index) => {
    if (index + 1 === dayNum) {
      box.classList.add('viewing');
    } else {
      box.classList.remove('viewing');
    }
  });
}

// Handle marking day as failed or restoring
function handleMarkFailed() {
  const dayNum = state.activeDay;
  const dayData = state.days[dayNum];
  
  if (dayData.status === 'fail') {
    // Restore day back to active
    dayData.status = 'active';
    saveState();
    renderStats();
    renderChecklist();
    renderGrid();
  } else {
    // Set status to failed
    if (state.mode === 'strict') {
      // In strict mode, failure forces a challenge reset!
      openConfirmModal(
        "Strict Mode: Challenge Failed",
        `Failing a task on Day ${dayNum} means resetting the challenge back to Day 1 according to the rules of 75 Hard. Would you like to restart the challenge now?`,
        () => {
          initializeNewChallenge();
          closeConfirmModal();
          renderAll();
        }
      );
    } else {
      // Flexible mode: just mark this day as failed, keep progress on other days
      openConfirmModal(
        `Mark Day ${dayNum} as Failed?`,
        "This day will be marked red in the grid. You will preserve your other days, but your current streak will be broken.",
        () => {
          dayData.status = 'fail';
          // Untick habits for failed day
          state.habits.forEach(h => {
            dayData.checklist[h.id] = false;
          });
          saveState();
          closeConfirmModal();
          renderAll();
        }
      );
    }
  }
}

// Setup background confetti celebration
function createCelebrationEffect() {
  // Simple micro-particles check animations
  const colors = ['#8b5cf6', '#06b6d4', '#10b981', '#ffffff'];
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.style.position = 'fixed';
    p.style.left = `${50 + (Math.random() - 0.5) * 40}vw`;
    p.style.top = `${50 + (Math.random() - 0.5) * 40}vh`;
    p.style.width = `${Math.random() * 8 + 4}px`;
    p.style.height = p.style.width;
    p.style.borderRadius = '50%';
    p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    p.style.pointerEvents = 'none';
    p.style.zIndex = '9999';
    p.style.transform = 'translateY(0)';
    p.style.transition = 'transform 1s ease-out, opacity 1s ease-out';
    
    document.body.appendChild(p);
    
    setTimeout(() => {
      p.style.transform = `translate(${(Math.random() - 0.5) * 200}px, ${(Math.random() - 0.5) * 200 - 150}px)`;
      p.style.opacity = '0';
    }, 10);
    
    setTimeout(() => {
      p.remove();
    }, 1000);
  }
}

// ==========================================================================
// Settings Modal Editor Handlers
// ==========================================================================

// Build and render habits list editor in settings modal
function renderSettingsHabits() {
  els.settingsHabitList.innerHTML = '';
  
  state.habits.forEach(habit => {
    const li = document.createElement('li');
    li.className = 'settings-habit-item';
    li.innerHTML = `
      <div class="settings-habit-info">
        <span class="habit-icon">${habit.icon}</span>
        <span class="settings-habit-name">${habit.name}</span>
      </div>
      <button class="btn-delete-habit" aria-label="Delete habit" data-id="${habit.id}">🗑️</button>
    `;
    
    // Add delete listener
    li.querySelector('.btn-delete-habit').addEventListener('click', (e) => {
      const id = e.currentTarget.getAttribute('data-id');
      deleteHabit(id);
    });
    
    els.settingsHabitList.appendChild(li);
  });
}

// Delete custom or default habit
function deleteHabit(habitId) {
  // Confirm deletion
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;
  
  openConfirmModal(
    "Delete Task?",
    `Are you sure you want to delete "${habit.name}"? This will delete all record history of this task for all 75 days.`,
    () => {
      state.habits = state.habits.filter(h => h.id !== habitId);
      validateDaysStructure();
      saveState();
      renderSettingsHabits();
      renderAll();
      closeConfirmModal();
    }
  );
}

// Open modal to add habit
function openAddHabitModal() {
  els.newHabitName.value = '';
  els.newHabitIcon.value = '📝';
  els.addHabitModal.classList.add('active');
}

// Submit addition of new habit
function submitAddHabit() {
  const name = els.newHabitName.value.trim();
  const icon = els.newHabitIcon.value.trim() || '📝';
  
  if (!name) {
    alert("Please enter a task name.");
    return;
  }
  
  const id = 'custom_' + Date.now();
  state.habits.push({ id, name, icon });
  
  validateDaysStructure();
  saveState();
  renderSettingsHabits();
  renderAll();
  
  els.addHabitModal.classList.remove('active');
}

// Save modal settings values
function saveSettings() {
  const selectedMode = els.modeStrict.checked ? 'strict' : 'flexible';
  const selectedDate = els.startDateInput.value;
  
  if (!selectedDate) {
    alert("Please choose a valid start date.");
    return;
  }
  
  const modeChanged = state.mode !== selectedMode;
  const dateChanged = state.startDate !== selectedDate;
  
  state.mode = selectedMode;
  state.startDate = selectedDate;
  
  if (dateChanged) {
    // If start date changed, update availability and default current active day to matching offset
    updateDaysAvailability();
    
    const today = new Date();
    today.setHours(0,0,0,0);
    const start = parseLocalDate(state.startDate);
    const diffTime = today - start;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    state.activeDay = Math.min(75, Math.max(1, diffDays));
  }
  
  saveState();
  renderAll();
  
  els.settingsModal.classList.remove('active');
}

// Open / Close helper for settings modal
function openSettingsModal() {
  els.startDateInput.value = state.startDate;
  if (state.mode === 'strict') {
    els.modeStrict.checked = true;
  } else {
    els.modeFlexible.checked = true;
  }
  
  renderSettingsHabits();
  els.settingsModal.classList.add('active');
}

// ==========================================================================
// Custom Confirmation Modal Dialog
// ==========================================================================
let confirmCallback = null;

function openConfirmModal(title, message, callback) {
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  confirmCallback = callback;
  els.confirmModal.classList.add('active');
}

function closeConfirmModal() {
  els.confirmModal.classList.remove('active');
  confirmCallback = null;
}

// ==========================================================================
// Theme Toggling (Light / Dark)
// ==========================================================================
function initTheme() {
  const html = document.documentElement;
  const currentTheme = state.theme || 'dark';
  html.setAttribute('data-theme', currentTheme);
  
  updateThemeButtonUI(currentTheme);
}

function toggleTheme() {
  const html = document.documentElement;
  const currentTheme = html.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  html.setAttribute('data-theme', newTheme);
  state.theme = newTheme;
  saveState();
  
  updateThemeButtonUI(newTheme);
}

function updateThemeButtonUI(theme) {
  const iconSpan = els.themeToggle.querySelector('.theme-icon');
  if (theme === 'dark') {
    iconSpan.textContent = '🌙';
  } else {
    iconSpan.textContent = '☀️';
  }
}

// ==========================================================================
// Central Render Loop & Event Registration
// ==========================================================================
function renderAll() {
  renderStats();
  renderChecklist();
  renderGrid();
}

function init() {
  cacheDOMElements();
  loadState();
  initTheme();
  
  updateDaysAvailability();
  renderAll();
  
  // Register Events
  els.themeToggle.addEventListener('click', toggleTheme);
  
  els.prevDayBtn.addEventListener('click', () => {
    if (state.activeDay > 1) {
      selectDay(state.activeDay - 1);
    }
  });
  
  els.nextDayBtn.addEventListener('click', () => {
    if (state.activeDay < 75) {
      selectDay(state.activeDay + 1);
    }
  });
  
  els.markFailedBtn.addEventListener('click', handleMarkFailed);
  
  els.footerResetBtn.addEventListener('click', () => {
    openConfirmModal(
      "Reset Entire Challenge?",
      "Are you absolutely sure you want to reset the challenge? All your checklist completions, streaks, and customization histories will be permanently wiped.",
      () => {
        initializeNewChallenge();
        closeConfirmModal();
        renderAll();
      }
    );
  });
  
  // Settings Events
  els.settingsBtn.addEventListener('click', openSettingsModal);
  els.closeSettingsBtn.addEventListener('click', () => {
    els.settingsModal.classList.remove('active');
  });
  
  els.addHabitBtn.addEventListener('click', openAddHabitModal);
  els.closeAddHabitBtn.addEventListener('click', () => {
    els.addHabitModal.classList.remove('active');
  });
  
  els.submitAddHabitBtn.addEventListener('click', submitAddHabit);
  els.saveSettingsBtn.addEventListener('click', saveSettings);
  
  // Confirm Dialog Events
  els.closeConfirmBtn.addEventListener('click', closeConfirmModal);
  els.cancelConfirmBtn.addEventListener('click', closeConfirmModal);
  els.okConfirmBtn.addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
  });
  
  // Close modals when clicking on overlay background
  window.addEventListener('click', (e) => {
    if (e.target === els.settingsModal) els.settingsModal.classList.remove('active');
    if (e.target === els.addHabitModal) els.addHabitModal.classList.remove('active');
    if (e.target === els.confirmModal) closeConfirmModal();
  });
}

// Run engine on load
document.addEventListener('DOMContentLoaded', init);
