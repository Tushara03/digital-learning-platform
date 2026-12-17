import React, { useState } from 'react';
import { Calendar } from 'lucide-react';

export const ActivityAnalyticsCard = ({ progress }) => {
  const weekly = progress?.weekly || {};
  const days = weekly.days || [
    { day: 'Mon', fullDay: 'Monday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Tue', fullDay: 'Tuesday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Wed', fullDay: 'Wednesday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Thu', fullDay: 'Thursday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Fri', fullDay: 'Friday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Sat', fullDay: 'Saturday', completedCount: 0, percentage: 0, isToday: false },
    { day: 'Sun', fullDay: 'Sunday', completedCount: 0, percentage: 0, isToday: false },
  ];

  const todayEntry = days.find((d) => d.isToday) || days[0];
  const [selectedDay, setSelectedDay] = useState(null);
  const activeDayName = selectedDay || todayEntry?.day || 'Mon';

  const weeklyCompleted = weekly.weeklyCompletedCount ?? 0;
  const weeklyTarget = weekly.weeklyTarget ?? 21;
  const weeklyPct = weekly.weeklyPercentage ?? 0;
  const maxDayCount = Math.max(3, ...days.map((d) => d.completedCount || 0));

  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0 }}>
            Weekly Progress
          </h3>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: '9999px',
              fontSize: '11px',
              color: 'var(--text-muted)',
            }}
          >
            <Calendar size={12} />
            <span>Mon – Sun</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
          <span style={{ fontSize: '36px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.5px' }}>
            {weeklyPct}%
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
            {weeklyCompleted} of {weeklyTarget} weekly goal ({weekly.activeDaysThisWeek || 0}/7 active days)
          </span>
        </div>
      </div>

      {/* Mon -> Sun Real Progress Bar Chart */}
      <div className="activity-bars-container">
        {days.map((d) => {
          const isActive = activeDayName === d.day;
          const count = d.completedCount || 0;
          const barHeight = count === 0 ? 12 : Math.max(22, Math.round((count / maxDayCount) * 84));
          return (
            <div
              key={d.day}
              className="activity-bar-column"
              onClick={() => setSelectedDay(d.day)}
              style={{ cursor: 'pointer' }}
            >
              {isActive && (
                <div className="chart-tooltip-cyan">
                  {count} {count === 1 ? 'task' : 'tasks'}
                </div>
              )}

              <div
                className={`activity-bar-capsule ${isActive ? 'active' : ''}`}
                style={{
                  height: `${barHeight}px`,
                  background: isActive
                    ? '#FFFFFF'
                    : count > 0
                    ? 'rgba(200, 245, 53, 0.55)'
                    : 'rgba(255, 255, 255, 0.09)',
                }}
              />

              <span
                className="activity-bar-label"
                style={{
                  color: d.isToday ? 'var(--accent-lime)' : (isActive ? '#FFFFFF' : 'var(--text-dim)'),
                  fontWeight: d.isToday || isActive ? 600 : 400,
                }}
              >
                {d.day}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
