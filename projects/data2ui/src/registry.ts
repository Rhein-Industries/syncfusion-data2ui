import type { Type } from '@angular/core';
import type { DataOf, Kind } from './kinds';
import type { SectionComponent } from './section';
import { BriefingSection } from './sections/briefing';
import { ControlSection } from './sections/control';
import { FactsSection } from './sections/facts';
import { FeedbackSection } from './sections/feedback';
import { HistorySection } from './sections/history';
import { MeasurementsSection } from './sections/measurements';
import { NextStepsSection } from './sections/next-steps';
import { TicketsSection } from './sections/tickets';

/**
 * Which component shows which data type? If a data type from the contract is missing, or if a component
 * does not match the data of its data type, the build fails.
 */
export const COMPONENTS: { [K in Kind]: Type<SectionComponent<DataOf<K>>> } = {
  briefing: BriefingSection,
  nextSteps: NextStepsSection,
  measurements: MeasurementsSection,
  facts: FactsSection,
  history: HistorySection,
  tickets: TicketsSection,
  feedback: FeedbackSection,
  control: ControlSection,
};
