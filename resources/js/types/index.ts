export interface SiteProps {
    registration_url: string;
    instagram_url: string;
    /** ISO date of the next edition, e.g. `2027-04-03`. */
    event_date: string;
    /** ISO date of the edition's last day, the same as `event_date` for a one-day edition. */
    event_end_date: string;
    event_place: string;
    edition: number;
}

export interface SharedProps {
    name: string;
    status: string | null;
    site: SiteProps;
    [key: string]: unknown;
}

export type Day = 'saturday' | 'sunday';

export const DAY_LABELS: Record<Day, string> = { saturday: 'Samedi', sunday: 'Dimanche' };

export interface RaceSummary {
    slug: string;
    name: string;
    tagline: string;
    distance_km: number | null;
    day: Day | null;
    start_time: string | null;
    price: string | null;
    color: string;
    logo_url: string | null;
    /** The race's own sign-up page, when it has one apart from the event's. */
    registration_url: string | null;
    position: number;
}

/** A race named in passing, in its colour. */
export type RaceLabel = Pick<RaceSummary, 'slug' | 'name' | 'color'>;

export type PartnerKind = 'partner' | 'supported';

export interface PartnerSummary {
    id: number;
    kind: PartnerKind;
    name: string;
    url: string | null;
    logo_url: string | null;
    description: string | null;
    position: number;
}

/** A point of a course: longitude, latitude, elevation in metres. */
export type TrackPoint = [number, number, number];

export interface Course {
    distance_km: number;
    elevation_gain_m: number;
    elevation_loss_m: number;
    min_elevation_m: number;
    max_elevation_m: number;
    track: TrackPoint[];
}

/** A point of a course's outline: metres east of the start, north of it, and above the lowest point. */
export type OutlinePoint = [number, number, number];

/** The course the home page's runner view follows. */
export interface RunnerCourse {
    race: RaceLabel;
    outline: OutlinePoint[];
}

export interface RaceDetail extends RaceSummary {
    description: string;
    record: string | null;
    gpx_url: string | null;
    /** Null on the public pages while the course is hidden. */
    course: Course | null;
    course_visible: boolean;
}

export interface ProgramEntry {
    id: number;
    day: Day;
    starts_at: string;
    title: string;
    description: string | null;
    race: RaceLabel | null;
}

export interface PageContent {
    slug: string;
    title: string;
    intro: string | null;
    body: string;
}

export interface AlbumSummary {
    id: number;
    title: string;
    year: number;
    url: string | null;
    cover_url: string | null;
    credit: string | null;
    position: number;
}
