import { google } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'];

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

export async function getTokensFromCode(code: string) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

export async function getCalendar(tokens: any) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);
  return google.calendar({ version: 'v3', auth: oauth2Client });
}

export interface GcalEventInput {
  summary: string;
  description?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  recurrence?: string[];
}

export async function createEvent(
  tokens: any,
  calendarId: string,
  event: GcalEventInput
): Promise<string | null> {
  try {
    const calendar = await getCalendar(tokens);
    const response = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: event.summary,
        description: event.description,
        start: event.start,
        end: event.end,
        recurrence: event.recurrence,
      },
    });
    return response.data.id || null;
  } catch (err: any) {
    console.error('Google Calendar createEvent error:', err.message);
    return null;
  }
}

export async function updateEvent(
  tokens: any,
  calendarId: string,
  eventId: string,
  event: GcalEventInput
): Promise<boolean> {
  try {
    const calendar = await getCalendar(tokens);
    await calendar.events.update({
      calendarId,
      eventId,
      requestBody: {
        summary: event.summary,
        description: event.description,
        start: event.start,
        end: event.end,
        recurrence: event.recurrence,
      },
    });
    return true;
  } catch (err: any) {
    console.error('Google Calendar updateEvent error:', err.message);
    return false;
  }
}

export async function deleteEvent(
  tokens: any,
  calendarId: string,
  eventId: string
): Promise<boolean> {
  try {
    const calendar = await getCalendar(tokens);
    await calendar.events.delete({ calendarId, eventId });
    return true;
  } catch (err: any) {
    console.error('Google Calendar deleteEvent error:', err.message);
    return false;
  }
}

export async function getFreeBusy(
  tokens: any,
  calendarId: string,
  timeMin: string,
  timeMax: string
): Promise<{ start: string; end: string }[]> {
  try {
    const calendar = await getCalendar(tokens);
    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin,
        timeMax,
        items: [{ id: calendarId }],
      },
    });
    const busy = response.data.calendars?.[calendarId]?.busy || [];
    return busy.map((b) => ({
      start: b.start || '',
      end: b.end || '',
    }));
  } catch (err: any) {
    console.error('Google Calendar freebusy error:', err.message);
    return [];
  }
}

export async function watchCalendar(
  tokens: any,
  calendarId: string,
  webhookUrl: string,
  channelId: string
): Promise<boolean> {
  try {
    const calendar = await getCalendar(tokens);
    await calendar.events.watch({
      calendarId,
      requestBody: {
        id: channelId,
        type: 'web_hook',
        address: webhookUrl,
      },
    });
    return true;
  } catch (err: any) {
    console.error('Google Calendar watch error:', err.message);
    return false;
  }
}

export async function listEvents(
  tokens: any,
  calendarId: string,
  syncToken?: string,
  timeMin?: string,
  timeMax?: string
): Promise<{ events: any[]; nextSyncToken?: string }> {
  try {
    const calendar = await getCalendar(tokens);
    const params: any = {
      calendarId,
      singleEvents: true,
      orderBy: 'startTime',
    };
    if (syncToken) {
      params.syncToken = syncToken;
    } else {
      params.timeMin = timeMin || new Date(0).toISOString();
      params.timeMax = timeMax || new Date('2100-01-01').toISOString();
    }
    const response = await calendar.events.list(params);
    return {
      events: response.data.items || [],
      nextSyncToken: response.data.nextSyncToken || undefined,
    };
  } catch (err: any) {
    console.error('Google Calendar listEvents error:', err.message);
    return { events: [] };
  }
}
