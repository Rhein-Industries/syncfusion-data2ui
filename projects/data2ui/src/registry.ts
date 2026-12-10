import type { Type } from '@angular/core';
import type { DataOf, Kind } from './kinds';
import type { SectionComponent } from './section';
import { BriefingSection } from './sections/briefing';
import { FactsSection } from './sections/facts';
import { FeedbackSection } from './sections/feedback';
import { HistorySection } from './sections/history';
import { MeasurementsSection } from './sections/measurements';
import { NextStepsSection } from './sections/next-steps';
import { TicketsSection } from './sections/tickets';

/**
 * Welche Komponente zeigt welchen Datentyp? Fehlt ein Typ aus dem Proto oder passt eine Komponente
 * nicht zu seinen Daten, schlägt der Build fehl.
 */
export const COMPONENTS: { [K in Kind]: Type<SectionComponent<DataOf<K>>> } = {
  briefing: BriefingSection,
  nextSteps: NextStepsSection,
  measurements: MeasurementsSection,
  facts: FactsSection,
  history: HistorySection,
  tickets: TicketsSection,
  feedback: FeedbackSection,
};
