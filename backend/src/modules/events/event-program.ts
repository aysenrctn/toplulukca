/** Programın bir adımı (plan 5.6). Saat, etkinliğin yerel saatidir (Europe/Istanbul). */
export interface EventProgramStep {
  /** `HH:MM`, 24 saat biçiminde. */
  time: string;
  text: string;
}

export const EVENT_PROGRAM_MAX_STEPS = 20;
export const EVENT_PROGRAM_TEXT_MAX_LENGTH = 120;
