let schedules = [];
let notifications = [];
let currentDate = new Date();
let viewDate = new Date();
let selectedDate = null;

// DOM elements
const currentTimeEl = document.getElementById('currentTime');
const currentDateEl = document.getElementById('currentDate');
const notificationCountEl = document.getElementById('notificationCount');
const notificationsContentEl = document.getElementById('notificationsContent');
const todaysSchedulesEl = document.getElementById('todaysSchedules');
const scheduleForm = document.getElementById('scheduleForm');
const calendarContainer = document.getElementById('calendarContainer');
const calendarModal = document.getElementById('calendarModal');
const closeModalBtn = document.getElementById('closeModal');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    loadSchedules();
    updateDateTime();
    renderCalendar();
    renderTodaysSchedules();
    checkNotifications();
    
    // Set minimum date to today
    document.getElementById('scheduleDate').min = new Date().toISOString().split('T')[0];
    
    // Start real-time updates
    setInterval(updateDateTime, 1000);
    setInterval(checkNotifications, 60000); // Check every minute
});

// Initialize event listeners
function initializeApp() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const view = this.dataset.view;
            switchView(view);
        });
    });
    
    // Schedule form
    scheduleForm.addEventListener('submit', handleScheduleSubmit);
    
    // Calendar modal
    calendarContainer.addEventListener('click', openCalendarModal);
    closeModalBtn.addEventListener('click', closeCalendarModal);
    calendarModal.addEventListener('click', function(e) {
        if (e.target === calendarModal) {
            closeCalendarModal();
        }
    });
    
    // Close modal on escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && calendarModal.classList.contains('active')) {
            closeCalendarModal();
        }
    });
}

// Switch between views
function switchView(view) {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    
    document.querySelector(`[data-view="${view}"]`).classList.add('active');
    document.getElementById(`${view}View`).classList.add('active');
    
    if (view === 'calendar') {
        renderFullCalendar();
    }
}

// Update date and time display
function updateDateTime() {
    currentDate = new Date();
    
    const timeString = currentDate.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    });
    
    const dateString = currentDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    currentTimeEl.textContent = timeString;
    currentDateEl.textContent = dateString;
}

// Handle schedule form submission
function handleScheduleSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(scheduleForm);
    const title = document.getElementById('scheduleTitle').value;
    const description = document.getElementById('scheduleDescription').value;
    const date = document.getElementById('scheduleDate').value;
    const startTime = document.getElementById('startTime').value;
    const endTime = document.getElementById('endTime').value;
    const category = document.getElementById('category').value;
    const priority = document.getElementById('priority').value;
    
    // Get selected reminders
    const reminderCheckboxes = document.querySelectorAll('.reminder-options input[type="checkbox"]:checked');
    const reminders = Array.from(reminderCheckboxes).map(cb => parseInt(cb.value));
    
    if (!title || !date || !startTime || !endTime) {
        alert('Please fill in all required fields');
        return;
    }
    
    const startDateTime = new Date(`${date}T${startTime}`);
    const endDateTime = new Date(`${date}T${endTime}`);
    
    if (endDateTime <= startDateTime) {
        alert('End time must be after start time');
        return;
    }
    
    const schedule = {
        id: Date.now().toString(),
        title,
        description,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        category,
        priority,
        reminders,
        isCompleted: false
    };
    
    schedules.push(schedule);
    saveSchedules();
    renderCalendar();
    renderTodaysSchedules();
    renderFullCalendar();
    
    // Reset form
    scheduleForm.reset();
    document.getElementById('scheduleDate').min = new Date().toISOString().split('T')[0];
    
    // Reset default reminders
    document.querySelector('.reminder-options input[value="5"]').checked = true;
    document.querySelector('.reminder-options input[value="15"]').checked = true;
    
    alert('Schedule created successfully!');
}

// Load schedules from localStorage
function loadSchedules() {
    const saved = localStorage.getItem('schedulepro_schedules');
    if (saved) {
        schedules = JSON.parse(saved);
    }
}

// Save schedules to localStorage
function saveSchedules() {
    localStorage.setItem('schedulepro_schedules', JSON.stringify(schedules));
}

// Get schedules for a specific date
function getSchedulesForDate(date) {
    return schedules.filter(schedule => {
        const scheduleDate = new Date(schedule.startTime);
        return scheduleDate.toDateString() === date.toDateString();
    });
}

// Check for notifications
function checkNotifications() {
    const now = currentDate.getTime();
    const newNotifications = [];
    
    schedules.forEach(schedule => {
        const startTime = new Date(schedule.startTime).getTime();
        const endTime = new Date(schedule.endTime).getTime();
        
        // Check for reminder notifications
        schedule.reminders.forEach(reminderMinutes => {
            const reminderTime = startTime - (reminderMinutes * 60 * 1000);
            
            // If it's time for a reminder (within 1 minute window)
            if (now >= reminderTime && now <= reminderTime + 60000) {
                const notificationId = `reminder-${schedule.id}-${reminderMinutes}`;
                if (!notifications.find(n => n.id === notificationId)) {
                    newNotifications.push({
                        id: notificationId,
                        scheduleId: schedule.id,
                        title: 'Upcoming Schedule',
                        message: `"${schedule.title}" starts in ${reminderMinutes} minutes`,
                        type: 'reminder',
                        timestamp: new Date()
                    });
                }
            }
        });
        
        // Check for ending soon notification (5 minutes before end)
        const endingSoonTime = endTime - (5 * 60 * 1000);
        if (now >= endingSoonTime && now <= endingSoonTime + 60000 && now < endTime) {
            const notificationId = `ending-${schedule.id}`;
            if (!notifications.find(n => n.id === notificationId)) {
                newNotifications.push({
                    id: notificationId,
                    scheduleId: schedule.id,
                    title: 'Schedule Ending Soon',
                    message: `"${schedule.title}" ends in 5 minutes`,
                    type: 'ending',
                    timestamp: new Date()
                });
            }
        }
        
        // Check for overdue notification
        if (now > endTime && !schedule.isCompleted) {
            const notificationId = `overdue-${schedule.id}`;
            if (!notifications.find(n => n.id === notificationId)) {
                newNotifications.push({
                    id: notificationId,
                    scheduleId: schedule.id,
                    title: 'Schedule Overdue',
                    message: `"${schedule.title}" has ended and is not marked as completed`,
                    type: 'overdue',
                    timestamp: new Date()
                });
            }
        }
    });
    
    notifications.push(...newNotifications);
    renderNotifications();
}

// Render notifications
function renderNotifications() {
    const count = notifications.length;
    notificationCountEl.textContent = count;
    notificationCountEl.classList.toggle('hidden', count === 0);
    
    if (count === 0) {
        notificationsContentEl.innerHTML = `
            <div class="no-notifications">
                <span class="bell-large">🔔</span>
                <p>No notifications at the moment</p>
            </div>
        `;
        return;
    }
    
    const notificationsHtml = notifications.map(notification => `
        <div class="notification-item ${notification.type}">
            <div class="notification-content">
                <div class="notification-title">${notification.title}</div>
                <div class="notification-message">${notification.message}</div>
                <div class="notification-time">
                    ${notification.timestamp.toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                    })}
                </div>
            </div>
            <button class="dismiss-btn" onclick="dismissNotification('${notification.id}')">✕</button>
        </div>
    `).join('');
    
    notificationsContentEl.innerHTML = notificationsHtml;
}

// Dismiss notification
function dismissNotification(notificationId) {
    notifications = notifications.filter(n => n.id !== notificationId);
    renderNotifications();
}

// Render today's schedules
function renderTodaysSchedules() {
    const today = new Date();
    const todaySchedules = getSchedulesForDate(today)
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    
    if (todaySchedules.length === 0) {
        todaysSchedulesEl.innerHTML = '<p class="no-schedules">No schedules for today</p>';
        return;
    }
    
    const schedulesHtml = todaySchedules.map(schedule => `
        <div class="schedule-item">
            <div class="schedule-info">
                <h4>${schedule.title}</h4>
                <div class="schedule-time">
                    ${new Date(schedule.startTime).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                    })} - ${new Date(schedule.endTime).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                    })}
                </div>
            </div>
            <span class="priority-badge priority-${schedule.priority}">${schedule.priority}</span>
        </div>
    `).join('');
    
    todaysSchedulesEl.innerHTML = schedulesHtml;
}

// Calendar functions
function renderCalendar() {
    const calendarHtml = generateCalendarHtml(viewDate, false);
    document.getElementById('calendarMini').innerHTML = calendarHtml;
}

function renderFullCalendar() {
    const calendarHtml = generateCalendarHtml(viewDate, true);
    document.getElementById('fullCalendar').innerHTML = calendarHtml;
}

function generateCalendarHtml(date, isFullView) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const today = new Date();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    let html = `
        <div class="calendar">
            <div class="calendar-header-nav">
                <button class="nav-btn-calendar" onclick="previousMonth()">‹</button>
                <div class="month-year">${monthNames[month]} ${year}</div>
                <button class="nav-btn-calendar" onclick="nextMonth()">›</button>
            </div>
            <div class="calendar-grid">
    `;
    
    // Day headers
    dayNames.forEach(day => {
        html += `<div class="day-header">${day}</div>`;
    });
    
    // Empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
        const prevMonthDay = new Date(year, month, -startingDayOfWeek + i + 1);
        html += `<div class="calendar-day other-month">
            <div class="day-number">${prevMonthDay.getDate()}</div>
        </div>`;
    }
    
    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
        const currentDay = new Date(year, month, day);
        const isToday = currentDay.toDateString() === today.toDateString();
        const daySchedules = getSchedulesForDate(currentDay);
        
        let dayClass = 'calendar-day';
        if (isToday) dayClass += ' today';
        if (selectedDate && currentDay.toDateString() === selectedDate.toDateString()) {
            dayClass += ' selected';
        }
        
        html += `<div class="${dayClass}" onclick="selectDate('${currentDay.toISOString()}')">
            <div class="day-number">${day}</div>`;
        
        if (daySchedules.length > 0) {
            html += '<div class="schedule-dots">';
            const maxDots = isFullView ? daySchedules.length : Math.min(daySchedules.length, 3);
            for (let i = 0; i < maxDots; i++) {
                const schedule = daySchedules[i];
                html += `<div class="schedule-dot dot-${schedule.priority}" title="${schedule.title}"></div>`;
            }
            if (!isFullView && daySchedules.length > 3) {
                html += '<div class="schedule-dot" style="background: #999;" title="More schedules"></div>';
            }
            html += '</div>';
        }
        
        html += '</div>';
    }
    
    // Fill remaining cells
    const totalCells = Math.ceil((daysInMonth + startingDayOfWeek) / 7) * 7;
    const remainingCells = totalCells - (daysInMonth + startingDayOfWeek);
    
    for (let i = 1; i <= remainingCells; i++) {
        html += `<div class="calendar-day other-month">
            <div class="day-number">${i}</div>
        </div>`;
    }
    
    html += '</div></div>';
    
    return html;
}

function previousMonth() {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
    renderCalendar();
    renderFullCalendar();
}

function nextMonth() {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
    renderCalendar();
    renderFullCalendar();
}

function selectDate(dateString) {
    selectedDate = new Date(dateString);
    renderCalendar();
    renderFullCalendar();
}

// Modal functions
function openCalendarModal() {
    calendarModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    const modalCalendarHtml = generateCalendarHtml(viewDate, true);
    document.getElementById('modalCalendar').innerHTML = modalCalendarHtml;
}

function closeCalendarModal() {
    calendarModal.classList.remove('active');
    document.body.style.overflow = 'auto';
}

// Utility functions
function formatTime(date) {
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

function formatDate(date) {
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
    });
}

// Make functions globally available
window.previousMonth = previousMonth;
window.nextMonth = nextMonth;
window.selectDate = selectDate;
window.dismissNotification = dismissNotification;