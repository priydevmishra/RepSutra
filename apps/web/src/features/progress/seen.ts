const KEY = 'repsutra-report-seen';

/** Latest report week the user has opened (drives the "report ready" card on Today). */
export const reportSeen = (): string => localStorage.getItem(KEY) ?? '';
export const markReportSeen = (weekStart: string) => {
  if (weekStart > reportSeen()) localStorage.setItem(KEY, weekStart);
};
