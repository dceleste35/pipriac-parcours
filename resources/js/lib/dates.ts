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
