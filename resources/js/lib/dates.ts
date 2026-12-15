const EVENT_DATE = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

/** Formats an ISO date such as `2027-04-03` as "samedi 3 avril 2027", the same on server and client. */
export function formatEventDate(isoDate: string) {
    return EVENT_DATE.format(new Date(`${isoDate}T00:00:00Z`));
}

const MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * Formats the days of an edition, such as "3 et 4 avril 2027" or "du 30 avril au 1er mai 2027", the same on
 * server and client. A one-day edition reads as `formatEventDate` does.
 */
export function formatEventDates(startIso: string, endIso: string) {
    const [start, end] = [new Date(`${startIso}T00:00:00Z`), new Date(`${endIso}T00:00:00Z`)];

    if (end <= start) {
        return formatEventDate(startIso);
    }

    const day = (date: Date) => (date.getUTCDate() === 1 ? '1er' : String(date.getUTCDate()));
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);

    if (start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear()) {
        return days === 1
            ? `${day(start)} et ${day(end)} ${MONTH_YEAR.format(end)}`
            : `du ${day(start)} au ${day(end)} ${MONTH_YEAR.format(end)}`;
    }

    const first = `${day(start)} ${DAY_MONTH.format(start).split(' ').slice(1).join(' ')}`;
    const year = start.getUTCFullYear() === end.getUTCFullYear() ? '' : ` ${start.getUTCFullYear()}`;

    return `du ${first}${year} au ${day(end)} ${MONTH_YEAR.format(end)}`;
}
