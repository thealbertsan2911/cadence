import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  startOfWeek, addDays, format, isSameDay, startOfDay,
  addHours, parseISO, setHours, setMinutes,
  startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday,
  addMonths, subMonths, subDays, addWeeks, subWeeks, endOfWeek
} from 'date-fns';
import { api } from '../utils/api';
import { Occurrence, BusyBlock } from '../utils/types';

type ViewMode = 'day' | 'week' | 'month';

interface Props {
  onSlotClick: (start: Date, end: Date) => void;
  onAppointmentClick: (occurrence: Occurrence) => void;
}

const DAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_MIN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8);
const HOUR_HEIGHT = 60;

export default function CalendarView({ onSlotClick, onAppointmentClick }: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [busyBlocks, setBusyBlocks] = useState<BusyBlock[]>([]);
  const [now, setNow] = useState(new Date());
  const bodyRef = useRef<HTMLDivElement>(null);
  const today = new Date();

  // Compute range based on view mode
  const range = useMemo(() => {
    switch (viewMode) {
      case 'day':
        return {
          from: startOfDay(currentDate),
          to: addDays(startOfDay(currentDate), 1),
          days: [currentDate],
          label: format(currentDate, 'EEEE, MMMM d, yyyy'),
        };
      case 'week': {
        const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
        return {
          from: weekStart,
          to: addDays(weekStart, 7),
          days: Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
          label: `${format(weekStart, 'MMM d')} — ${format(addDays(weekStart, 6), 'MMM d, yyyy')}`,
        };
      }
      case 'month': {
        const mStart = startOfMonth(currentDate);
        const mEnd = endOfMonth(currentDate);
        const monthDays = eachDayOfInterval({ start: mStart, end: mEnd });
        return {
          from: mStart,
          to: mEnd,
          days: monthDays,
          label: format(currentDate, 'MMMM yyyy'),
        };
      }
    }
  }, [viewMode, currentDate]);

  // Fetch data
  useEffect(() => {
    const from = range.from.toISOString();
    const to = range.to.toISOString();
    api.getAppointments(from, to).then(setOccurrences).catch(console.error);
    api.getAvailability(from, to).then(setBusyBlocks).catch(console.error);
  }, [range.from, range.to]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Navigation
  const goBack = useCallback(() => {
    switch (viewMode) {
      case 'day': setCurrentDate(d => subDays(d, 1)); break;
      case 'week': setCurrentDate(d => subWeeks(d, 1)); break;
      case 'month': setCurrentDate(d => subMonths(d, 1)); break;
    }
  }, [viewMode]);

  const goForward = useCallback(() => {
    switch (viewMode) {
      case 'day': setCurrentDate(d => addDays(d, 1)); break;
      case 'week': setCurrentDate(d => addWeeks(d, 1)); break;
      case 'month': setCurrentDate(d => addMonths(d, 1)); break;
    }
  }, [viewMode]);

  const goToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  const isCurrentPeriod = useMemo(() => {
    switch (viewMode) {
      case 'day': return isSameDay(currentDate, today);
      case 'week': return isSameDay(startOfWeek(currentDate, { weekStartsOn: 1 }), startOfWeek(today, { weekStartsOn: 1 }));
      case 'month': return isSameMonth(currentDate, today);
    }
  }, [viewMode, currentDate, today]);

  // Slot click for day/week view
  const handleSlotClick = (day: Date, hour: number) => {
    const start = setMinutes(setHours(day, hour), 0);
    const end = setMinutes(setHours(day, hour + 1), 0);
    onSlotClick(start, end);
  };

  // Day header click in month view -> switch to day view
  const handleMonthDayClick = (day: Date) => {
    setCurrentDate(day);
    setViewMode('day');
  };

  // Appointments for a given day
  const apptsForDay = (day: Date) =>
    occurrences.filter(o => isSameDay(parseISO(o.occurrence_ts), day) && o.status !== 'cancelled');

  const googleBusyForDay = (day: Date) =>
    busyBlocks.filter(b => isSameDay(parseISO(b.start), day) && b.source !== 'app');

  // Now line top position (day/week views)
  const nowLineTop = (now.getHours() + now.getMinutes() / 60 - 8) * HOUR_HEIGHT;
  const showNowLine = (viewMode === 'day' || viewMode === 'week') && isCurrentPeriod && now.getHours() >= 8 && now.getHours() < 20;

  // Scroll to current time on mount for day/week
  useEffect(() => {
    if ((viewMode === 'day' || viewMode === 'week') && bodyRef.current) {
      const scrollTo = Math.max(0, (now.getHours() - 8) * HOUR_HEIGHT - 100);
      bodyRef.current.scrollTop = scrollTo;
    }
  }, [viewMode]);

  const numCols = viewMode === 'day' ? 1 : viewMode === 'week' ? 7 : 1;

  // ========== RENDER ==========
  return (
    <div className="week-view">
      {/* Navigation + View Toggle */}
      <div style={{
        display: 'flex', alignItems: 'center', padding: '8px 16px', gap: '8px',
        borderBottom: '1px solid var(--line)', background: 'var(--surface)', flexWrap: 'wrap'
      }}>
        <button className="btn btn-ghost btn-sm" onClick={goBack}>&larr;</button>
        <button className="btn btn-soft btn-sm" onClick={goToday}>Today</button>
        <button className="btn btn-ghost btn-sm" onClick={goForward}>&rarr;</button>
        <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 'var(--fs--1)', fontVariantNumeric: 'tabular-nums' }}>
          {range.label}
        </span>

        {/* View toggle */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '2px', background: 'var(--bg)', borderRadius: 'var(--radius-sm)', padding: '2px' }}>
          {(['day', 'week', 'month'] as ViewMode[]).map(mode => (
            <button
              key={mode}
              className={`btn btn-sm ${viewMode === mode ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setViewMode(mode)}
              style={{ textTransform: 'capitalize', padding: '2px 10px', fontSize: 'var(--fs--2)' }}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* ===== MONTH VIEW ===== */}
      {viewMode === 'month' && (
        <MonthView
          currentDate={currentDate}
          apptsForDay={apptsForDay}
          googleBusyForDay={googleBusyForDay}
          onDayClick={handleMonthDayClick}
          onAppointmentClick={onAppointmentClick}
        />
      )}

      {/* ===== DAY / WEEK VIEW ===== */}
      {(viewMode === 'day' || viewMode === 'week') && (
        <>
          {/* Day headers */}
          <div className="week-header">
            <div style={{ width: '60px' }} />
            {range.days.map((day, i) => (
              <div key={i} className={`week-header-day ${isSameDay(day, today) ? 'today' : ''}`}>
                {viewMode === 'week' && <span>{DAYS_SHORT[i]}</span>}
                <span className="day-num">{format(day, 'd')}</span>
              </div>
            ))}
          </div>

          {/* Time grid */}
          <div className="week-body" ref={bodyRef}>
            <div>
              {HOURS.map(h => (
                <div key={h} className="time-gutter" style={{ lineHeight: `${HOUR_HEIGHT}px` }}>
                  {format(setHours(new Date(), h), 'ha')}
                </div>
              ))}
            </div>

            {range.days.map((day, dayIndex) => (
              <div key={dayIndex} className="day-column" style={viewMode === 'day' ? { borderLeft: 'none' } : {}}>
                {/* Hour slots */}
                {HOURS.map(h => (
                  <div key={h} className="hour-slot" onClick={() => handleSlotClick(day, h)} />
                ))}

                {/* Appointment blocks */}
                {apptsForDay(day).map(o => {
                  const d = parseISO(o.occurrence_ts);
                  const hourDecimal = d.getHours() + d.getMinutes() / 60;
                  const height = ((o.duration_min || 60) / 60) * HOUR_HEIGHT;
                  return (
                    <div
                      key={o.id}
                      className="appt-block"
                      style={{ top: `${(hourDecimal - 8) * HOUR_HEIGHT}px`, height: `${height}px` }}
                      onClick={(e) => { e.stopPropagation(); onAppointmentClick(o); }}
                    >
                      <div className="appt-title">{o.client_name || o.title || 'Appointment'}</div>
                      <div className="appt-time">{format(d, 'h:mm a')}</div>
                    </div>
                  );
                })}

                {/* Busy blocks */}
                {googleBusyForDay(day).map((b, i) => {
                  const start = parseISO(b.start);
                  const end = parseISO(b.end);
                  const hourDecimal = start.getHours() + start.getMinutes() / 60;
                  const endDecimal = end.getHours() + end.getMinutes() / 60;
                  const height = Math.max((endDecimal - hourDecimal) * HOUR_HEIGHT, 8);
                  return (
                    <div
                      key={`busy-${i}`}
                      className="busy-block striped"
                      style={{ top: `${(hourDecimal - 8) * HOUR_HEIGHT}px`, height: `${height}px` }}
                      title={b.title}
                    >
                      <div style={{ padding: '2px 4px', fontSize: 'var(--fs--2)', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {b.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Now line */}
            {showNowLine && <div className="now-line" style={{ top: `${nowLineTop}px`, left: '60px', right: '0' }} />}
          </div>
        </>
      )}
    </div>
  );
}

// ===== MONTH VIEW SUB-COMPONENT =====
function MonthView({
  currentDate, apptsForDay, googleBusyForDay, onDayClick, onAppointmentClick
}: {
  currentDate: Date;
  apptsForDay: (d: Date) => Occurrence[];
  googleBusyForDay: (d: Date) => BusyBlock[];
  onDayClick: (d: Date) => void;
  onAppointmentClick: (o: Occurrence) => void;
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const allDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Calculate leading empty cells (Mon-based: Mon=0, Tue=1, ..., Sun=6)
  const startDow = (getDay(monthStart) + 6) % 7; // convert Sun=0..Sat=6 to Mon=0..Sun=6
  const endDow = (getDay(monthEnd) + 6) % 7;
  const trailingCells = 6 - endDow;

  const today = new Date();

  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 'var(--space-3)' }}>
      {/* Day-of-week header */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px',
        marginBottom: 'var(--space-2)', textAlign: 'center',
        fontSize: 'var(--fs--2)', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em'
      }}>
        {DAYS_MIN.map(d => <div key={d}>{d}</div>)}
      </div>

      {/* Calendar grid */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px',
        flex: 1, alignContent: 'start'
      }}>
        {/* Leading empty cells */}
        {Array.from({ length: startDow }).map((_, i) => (
          <div key={`empty-start-${i}`} />
        ))}

        {allDays.map(day => {
          const appts = apptsForDay(day);
          const busy = googleBusyForDay(day);
          const isTodayDate = isSameDay(day, today);
          const hasEvents = appts.length > 0 || busy.length > 0;

          return (
            <div
              key={day.toISOString()}
              className="month-cell"
              onClick={() => onDayClick(day)}
              style={{
                minHeight: '80px',
                padding: 'var(--space-1)',
                borderRadius: 'var(--radius-sm)',
                border: isTodayDate ? '2px solid var(--primary)' : '1px solid var(--line)',
                background: isTodayDate ? 'var(--primary-soft)' : 'var(--surface)',
                cursor: 'pointer',
                transition: 'background var(--duration-fast) var(--ease-out)',
                fontSize: 'var(--fs--2)',
                overflow: 'hidden',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--primary-soft)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = isTodayDate ? 'var(--primary-soft)' : 'var(--surface)'; }}
            >
              <div style={{
                fontWeight: isTodayDate ? 700 : 400,
                color: isTodayDate ? 'var(--primary)' : 'var(--text)',
                marginBottom: '2px',
                fontVariantNumeric: 'tabular-nums',
              }}>
                {format(day, 'd')}
              </div>

              {/* Appointment dots */}
              {appts.slice(0, 3).map(a => (
                <div
                  key={a.id}
                  onClick={(e) => { e.stopPropagation(); onAppointmentClick(a); }}
                  style={{
                    background: 'var(--primary)',
                    color: 'white',
                    borderRadius: '2px',
                    padding: '0 4px',
                    marginBottom: '1px',
                    fontSize: 'var(--fs--2)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    lineHeight: '1.6',
                  }}
                  title={a.client_name || a.title}
                >
                  {a.client_name || a.title || 'Appt'}
                </div>
              ))}

              {/* Busy indicator */}
              {appts.length === 0 && busy.length > 0 && (
                <div style={{
                  background: 'repeating-linear-gradient(45deg, transparent, transparent 2px, var(--busy-stripe) 2px, var(--busy-stripe) 4px)',
                  borderRadius: '2px',
                  height: '6px',
                  width: '100%',
                }} />
              )}

              {/* Overflow indicator */}
              {appts.length > 3 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 'var(--fs--2)' }}>
                  +{appts.length - 3} more
                </div>
              )}
            </div>
          );
        })}

        {/* Trailing empty cells */}
        {Array.from({ length: trailingCells }).map((_, i) => (
          <div key={`empty-end-${i}`} />
        ))}
      </div>
    </div>
  );
}
