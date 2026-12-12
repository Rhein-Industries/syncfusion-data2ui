import type { Kind } from './section-component';

/** Everything the package itself says to the operator. The content of a case comes from the backend. */
export interface Data2uiTexts {
  /** Title of each data type. */
  titles: Readonly<Record<Kind, string>>;

  /** Read out for the buttons that switch between named sizes. */
  size: string;
  /** Read out while the first state is on its way. */
  loading: string;

  offline: string;
  busy: string;
  tooLarge: string;
  signedOut: string;
  denied: string;
  rejected: string;

  outdated: string;
  empty: string;
  shortened: string;
  /** The backend sent data types that this version does not know. */
  unknown: string;
  controlUnavailable: string;
  invalidControl: string;
  invalidValue: string;
  assessedAt: (time: string) => string;

  sectionBroken: string;
  assistantBroken: string;
  retry: string;

  notSaved: string;
  tooManyInputs: string;
  saved: string;
  send: string;
  comment: string;
  commentPlaceholder: string;

  noMeasurements: (name: string) => string;
  limit: (value: string) => string;
  chartFailed: string;
  /** Read out for the chart. */
  chart: string;

  ticketNumber: string;
  ticketSubject: string;
  ticketStatus: string;
  ticketOpened: string;
  ticketStatuses: Readonly<Record<'unknown' | 'open' | 'inProgress' | 'closed', string>>;
}

/** The default. The order of the titles is also the order of the sections on screen. */
export const ENGLISH: Data2uiTexts = {
  titles: {
    briefing: 'Briefing',
    nextSteps: 'Next steps',
    measurements: 'Measurements',
    facts: 'Key facts',
    history: 'History',
    tickets: 'Tickets',
    feedback: 'Was this helpful?',
    control: 'Control',
  },
  size: 'Size',
  loading: 'Loading the assessment',
  offline: 'No connection to the assistant. Trying again.',
  busy: 'The assistant is overloaded. Trying again.',
  tooLarge: 'The assistant sent more data than allowed. Trying again.',
  signedOut: 'Your session has expired. Please sign in again.',
  denied: 'You do not have permission to see this case.',
  rejected: 'The assistant cannot show anything for this case.',
  outdated: 'The case has changed. A new assessment is on its way.',
  empty: 'There is no assessment for this case yet.',
  shortened: 'Very long content has been shortened.',
  unknown: 'More content will be visible after an update.',
  controlUnavailable: 'This control is unavailable in this app.',
  invalidControl: 'The data does not match this control.',
  invalidValue: 'Enter a valid value before sending.',
  assessedAt: (time) => `Assessed ${time}`,
  sectionBroken: 'This part cannot be shown.',
  assistantBroken: 'The assistant cannot be shown right now.',
  retry: 'Try again',
  notSaved: 'Not saved. Please try again.',
  tooManyInputs: 'Too many inputs. Please wait a moment.',
  saved: 'Saved',
  send: 'Send',
  comment: 'Comment',
  commentPlaceholder: 'Comment (optional)',
  noMeasurements: (name) => `${name}: no measurements yet.`,
  limit: (value) => `Limit ${value}`,
  chartFailed: 'The chart could not be loaded.',
  chart: 'Measurements over time',
  ticketNumber: 'Number',
  ticketSubject: 'Subject',
  ticketStatus: 'Status',
  ticketOpened: 'Opened',
  ticketStatuses: { unknown: 'Unknown', open: 'Open', inProgress: 'In progress', closed: 'Closed' },
};

/** German with Swiss spelling. */
export const GERMAN: Data2uiTexts = {
  titles: {
    briefing: 'Briefing',
    nextSteps: 'Nächste Schritte',
    measurements: 'Messwerte',
    facts: 'Angaben',
    history: 'Verlauf',
    tickets: 'Tickets',
    feedback: 'War das hilfreich?',
    control: 'Steuerelement',
  },
  size: 'Grösse',
  loading: 'Auswertung wird geladen',
  offline: 'Keine Verbindung zum Assistenten. Neuer Versuch läuft.',
  busy: 'Der Assistent ist gerade überlastet. Neuer Versuch läuft.',
  tooLarge: 'Der Assistent hat mehr Daten geschickt als erlaubt. Neuer Versuch läuft.',
  signedOut: 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.',
  denied: 'Für diesen Case fehlt dir die Berechtigung.',
  rejected: 'Zu diesem Case kann der Assistent nichts anzeigen.',
  outdated: 'Der Case hat sich geändert. Eine neue Auswertung folgt.',
  empty: 'Zu diesem Case gibt es noch keine Auswertung.',
  shortened: 'Sehr lange Inhalte sind gekürzt.',
  unknown: 'Weitere Inhalte sind erst nach einem Update sichtbar.',
  controlUnavailable: 'Dieses Steuerelement ist in dieser App nicht verfügbar.',
  invalidControl: 'Die Daten passen nicht zu diesem Steuerelement.',
  invalidValue: 'Gib vor dem Senden einen gültigen Wert ein.',
  assessedAt: (time) => `Ausgewertet ${time}`,
  sectionBroken: 'Dieser Teil lässt sich nicht anzeigen.',
  assistantBroken: 'Der Assistent lässt sich gerade nicht anzeigen.',
  retry: 'Nochmals versuchen',
  notSaved: 'Nicht gespeichert. Bitte nochmals versuchen.',
  tooManyInputs: 'Zu viele Eingaben. Bitte kurz warten.',
  saved: 'Gespeichert',
  send: 'Senden',
  comment: 'Kommentar',
  commentPlaceholder: 'Kommentar (freiwillig)',
  noMeasurements: (name) => `${name}: noch keine Messwerte.`,
  limit: (value) => `Grenzwert ${value}`,
  chartFailed: 'Das Diagramm liess sich nicht laden.',
  chart: 'Verlauf der Messwerte',
  ticketNumber: 'Nummer',
  ticketSubject: 'Betreff',
  ticketStatus: 'Status',
  ticketOpened: 'Eröffnet',
  ticketStatuses: { unknown: 'Unbekannt', open: 'Offen', inProgress: 'In Arbeit', closed: 'Erledigt' },
};
