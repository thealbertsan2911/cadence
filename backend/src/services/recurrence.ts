import { addDays, addWeeks, addMonths, isBefore, parseISO, format } from 'date-fns';

export interface ExpansionResult {
  occurrenceTimestamps: Date[];
}

export function expandRecurrence(
  startTs: Date,
  recurrence: 'none' | 'weekly' | 'fortnightly' | 'monthly',
  recurrenceCount?: number | null,
  untilDate?: Date | null
): ExpansionResult {
  if (recurrence === 'none') {
    return { occurrenceTimestamps: [startTs] };
  }

  const timestamps: Date[] = [startTs];
  const maxCount = recurrenceCount ?? 52;
  let current = new Date(startTs);

  for (let i = 1; i < maxCount; i++) {
    switch (recurrence) {
      case 'weekly':
        current = addWeeks(current, 1);
        break;
      case 'fortnightly':
        current = addWeeks(current, 2);
        break;
      case 'monthly':
        current = addMonths(current, 1);
        break;
    }

    if (untilDate && current > untilDate) break;
    timestamps.push(new Date(current));
  }

  return { occurrenceTimestamps: timestamps };
}

export function computeSendAt(occurrenceTs: Date, offsetMin: number): Date {
  return new Date(occurrenceTs.getTime() - offsetMin * 60 * 1000);
}
