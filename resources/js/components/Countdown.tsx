import { useEffect, useState } from 'react';

interface Props {
    /** ISO date of the event, e.g. `2027-04-03`. */
    date: string;
    /** Fits the four boxes on one line of a narrow panel. */
    compact?: boolean;
}

interface Remaining {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
}

const UNITS: { key: keyof Remaining; label: string }[] = [
    { key: 'days', label: 'jours' },
    { key: 'hours', label: 'heures' },
    { key: 'minutes', label: 'min' },
    { key: 'seconds', label: 's' },
];

/** Starts empty and ticks only in the browser, so the server render never disagrees with the client. */
export function Countdown({ date, compact = false }: Props) {
    const [remaining, setRemaining] = useState<Remaining | null>(null);

    useEffect(() => {
        const target = new Date(`${date}T00:00:00`).getTime();
        const tick = () => setRemaining(split(Math.max(0, target - Date.now())));

        tick();
        const timer = window.setInterval(tick, 1000);

        return () => window.clearInterval(timer);
    }, [date]);

    return (
        <dl
            aria-label="Compte à rebours avant le jour J"
            className={`flex ${compact ? 'w-full gap-2' : 'flex-wrap gap-3'}`}
        >
            {UNITS.map((unit) => (
                <div
                    key={unit.key}
                    className={`border border-ink-line bg-ink-soft py-3 ${compact ? 'min-w-0 flex-auto px-2 sm:px-4' : 'min-w-20 px-4'}`}
                >
                    <dd className={`display tabular-nums ${compact ? 'text-3xl min-[24rem]:text-4xl' : 'text-4xl'}`}>
                        {remaining ? String(remaining[unit.key]).padStart(2, '0') : '--'}
                    </dd>
                    <dt className="eyebrow text-xs text-paper-dim">{unit.label}</dt>
                </div>
            ))}
        </dl>
    );
}

function split(milliseconds: number): Remaining {
    const seconds = Math.floor(milliseconds / 1000);

    return {
        days: Math.floor(seconds / 86_400),
        hours: Math.floor((seconds % 86_400) / 3600),
        minutes: Math.floor((seconds % 3600) / 60),
        seconds: seconds % 60,
    };
}
