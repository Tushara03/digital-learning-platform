import React from 'react';
import { Flame, Trophy, CalendarCheck, Sparkles, ArrowRight } from 'lucide-react';

export const DailyProgressAndStreakCard = ({ progress, onStartLearning }) => {
  const daily = progress?.daily || {};
  const streak = progress?.streak || {};

  const completedToday = daily.completedToday ?? 0;
  const dailyTarget = daily.dailyTarget ?? 3;
  const dailyPct = daily.dailyPercentage ?? 0;
  const currentStreak = streak.currentStreak ?? 0;
  const longestStreak = streak.longestStreak ?? 0;
  const recentDays = daily.recentActivityDays || [];

  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
      {/* Daily Progress Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0 }}>
            Daily Progress &amp; Learning Streak
          </h3>
          <span className="badge-pill badge-lime" style={{ fontSize: '10.5px' }}>
            <CalendarCheck size={11} /> Today: {completedToday}/{dailyTarget}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '10px' }}>
          <span style={{ fontSize: '36px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.5px' }}>
            {dailyPct}%
          </span>
          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            {completedToday} {completedToday === 1 ? 'activity' : 'activities'} completed today
          </span>
        </div>

        <div style={{ height: '7px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '9999px', overflow: 'hidden', marginBottom: '8px' }}>
          <div
            style={{
              width: `${dailyPct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--accent-lime), var(--accent-cyan))',
              borderRadius: '9999px',
              transition: 'width 0.3s ease'
            }}
          />
        </div>

        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
          Today: {daily.lessonsToday || 0} Lessons • {daily.quizzesToday || 0} Quizzes • {daily.homeworkToday || 0} Homework
        </div>
      </div>

      {/* Streaks Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div
          className="glass-panel-nested"
          style={{ padding: '12px 14px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}
        >
          <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(247, 163, 54, 0.16)', color: '#F7A336', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Flame size={17} />
          </div>
          <div>
            <div style={{ fontSize: '17px', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.1 }}>
              {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Current Streak</div>
          </div>
        </div>

        <div
          className="glass-panel-nested"
          style={{ padding: '12px 14px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}
        >
          <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(43, 209, 199, 0.15)', color: '#2BD1C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Trophy size={16} />
          </div>
          <div>
            <div style={{ fontSize: '17px', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.1 }}>
              {longestStreak} {longestStreak === 1 ? 'Day' : 'Days'}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Longest Streak</div>
          </div>
        </div>
      </div>

      {/* Recent Day-by-Day Activity Log OR Call to Action */}
      {recentDays.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Recent Daily Activity
          </div>
          {recentDays.slice(0, 2).map((d) => (
            <div
              key={d.dateKey}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '7px 10px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.03)',
                fontSize: '11.5px'
              }}
            >
              <span style={{ color: '#E2E8F0', fontWeight: 500 }}>{d.dateKey}</span>
              <span style={{ color: 'var(--accent-lime)', fontWeight: 600 }}>
                {d.count} {d.count === 1 ? 'activity' : 'activities'}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <button
          type="button"
          className="btn-primary-glass"
          onClick={onStartLearning}
          style={{ padding: '10px 16px', fontSize: '12.5px' }}
        >
          <Sparkles size={14} color="var(--accent-lime)" />
          <span>Complete a Lesson or Quiz Today</span>
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
};
