import 'maplibre-gl/dist/maplibre-gl.css';

import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { bearingBetween, kilometreMarks, measure, positionAt, turnTowards } from '../lib/course';
import type { CourseLine, LngLat } from '../lib/course';
import type { Course } from '../types';

interface Props {
    course: Course;
    /** The race's colour, used for the track. */
    color: string;
}

type Status = 'loading' | 'ready' | 'unavailable';

const ORTHO_TILES =
    'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
const RELIEF_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

// Pipriac is gentle country: without exaggeration the relief reads as flat.
const RELIEF_EXAGGERATION = 2.5;
const OVERVIEW = { pitch: 55, bearing: -15 };
const FLIGHT = { pitch: 68, zoom: 16.4, lookAheadMetres: 90, turnRate: 0.04 };
const LOOP_GAP_METRES = 60;

const LOCALE = {
    'NavigationControl.ZoomIn': 'Zoomer',
    'NavigationControl.ZoomOut': 'Dézoomer',
    'NavigationControl.ResetBearing': 'Faire glisser pour tourner la carte, cliquer pour remettre le nord en haut',
    'CooperativeGesturesHandler.WindowsHelpText': 'Maintenez Ctrl et utilisez la molette pour zoomer',
    'CooperativeGesturesHandler.MacHelpText': 'Maintenez ⌘ et utilisez la molette pour zoomer',
    'CooperativeGesturesHandler.MobileHelpText': 'Utilisez deux doigts pour déplacer la carte',
};

export function CourseMap3D({ course, color }: Props) {
    const line = useMemo(() => measure(course.track), [course.track]);
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const cursorRef = useRef<Marker | null>(null);
    const metresRef = useRef(0);

    const [status, setStatus] = useState<Status>('loading');
    const [metres, setMetres] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [canAnimate, setCanAnimate] = useState(false);

    const moveCursor = useCallback(
        (target: number) => {
            const clamped = Math.min(Math.max(target, 0), line.total);

            metresRef.current = clamped;
            cursorRef.current?.setLngLat(positionAt(line, clamped).position);
            setMetres(clamped);
        },
        [line],
    );

    useEffect(() => {
        setCanAnimate(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }, []);

    useEffect(() => {
        let cancelled = false;
        let map: MapLibreMap | null = null;

        const mount = async () => {
            const [maplibre, worker] = await Promise.all([
                import('maplibre-gl'),
                import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
            ]);

            if (cancelled || !containerRef.current) {
                return;
            }

            // The bundler moves the worker away from the library, so it has to be told where it went...
            maplibre.setWorkerUrl(worker.default);

            map = new maplibre.Map({
                container: containerRef.current,
                style: {
                    version: 8,
                    sources: {
                        ortho: {
                            type: 'raster',
                            tiles: [ORTHO_TILES],
                            tileSize: 256,
                            maxzoom: 19,
                            attribution: 'Photo aérienne © IGN',
                        },
                        relief: {
                            type: 'raster-dem',
                            tiles: [RELIEF_TILES],
                            tileSize: 256,
                            maxzoom: 15,
                            encoding: 'terrarium',
                            attribution: 'Relief : Mapzen, AWS Terrain Tiles',
                        },
                    },
                    layers: [{ id: 'ortho', type: 'raster', source: 'ortho' }],
                    terrain: { source: 'relief', exaggeration: RELIEF_EXAGGERATION },
                    sky: {
                        'sky-color': '#8fbfee',
                        'horizon-color': '#f3e6d2',
                        'fog-color': '#e8e2d6',
                        'fog-ground-blend': 0.7,
                        'horizon-fog-blend': 0.6,
                        'sky-horizon-blend': 0.7,
                    },
                },
                bounds: boundsOf(line),
                fitBoundsOptions: { padding: 48 },
                pitch: OVERVIEW.pitch,
                bearing: OVERVIEW.bearing,
                maxPitch: 80,
                cooperativeGestures: true,
                locale: LOCALE,
                attributionControl: { compact: true },
            });

            mapRef.current = map;
            map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), 'top-right');
            map.on('dragstart', () => setPlaying(false));

            map.on('load', () => {
                if (cancelled || !map) {
                    return;
                }

                map.addSource('course', {
                    type: 'geojson',
                    data: {
                        type: 'Feature',
                        properties: {},
                        geometry: { type: 'LineString', coordinates: line.points.map(([lon, lat]) => [lon, lat]) },
                    },
                });
                map.addLayer({
                    id: 'course-casing',
                    type: 'line',
                    source: 'course',
                    layout: { 'line-cap': 'round', 'line-join': 'round' },
                    paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 },
                });
                map.addLayer({
                    id: 'course-line',
                    type: 'line',
                    source: 'course',
                    layout: { 'line-cap': 'round', 'line-join': 'round' },
                    paint: { 'line-color': color, 'line-width': 5 },
                });

                for (const mark of kilometreMarks(line)) {
                    new maplibre.Marker({ element: label(String(mark.km), KM_MARK) })
                        .setLngLat(mark.position)
                        .addTo(map);
                }

                for (const end of courseEnds(line)) {
                    new maplibre.Marker({ element: label(end.text, END_MARK), anchor: 'bottom', offset: [0, -10] })
                        .setLngLat(end.position)
                        .addTo(map);
                }

                const cursor = label('', CURSOR_MARK);
                cursor.style.backgroundColor = color;
                cursorRef.current = new maplibre.Marker({ element: cursor })
                    .setLngLat(positionAt(line, metresRef.current).position)
                    .addTo(map);

                setStatus('ready');
            });
        };

        mount().catch(() => {
            if (!cancelled) {
                setStatus('unavailable');
            }
        });

        return () => {
            cancelled = true;
            cursorRef.current = null;
            mapRef.current = null;
            map?.remove();
        };
    }, [line, color]);

    useEffect(() => {
        const map = mapRef.current;

        if (!playing || !map) {
            return;
        }

        if (metresRef.current >= line.total) {
            moveCursor(0);
        }

        const speed = line.total / flightSeconds(line.total);
        let bearing = headingAt(line, metresRef.current);
        let previous = 0;
        let frame = 0;

        const advance = (now: number) => {
            const elapsed = previous === 0 ? 0 : Math.min(0.1, (now - previous) / 1000);
            const target = metresRef.current + speed * elapsed;
            previous = now;

            if (target >= line.total) {
                moveCursor(line.total);
                setPlaying(false);

                return;
            }

            bearing = turnTowards(bearing, headingAt(line, target), FLIGHT.turnRate);
            map.jumpTo({ center: positionAt(line, target).position, bearing, pitch: FLIGHT.pitch, zoom: FLIGHT.zoom });
            moveCursor(target);
            frame = requestAnimationFrame(advance);
        };

        // Glide to the runner first, so the flight doesn't start with a jump cut...
        const start = () => {
            frame = requestAnimationFrame(advance);
        };
        map.once('moveend', start);
        map.easeTo({
            center: positionAt(line, metresRef.current).position,
            bearing,
            pitch: FLIGHT.pitch,
            zoom: FLIGHT.zoom,
            duration: 1600,
        });

        return () => {
            map.off('moveend', start);
            map.stop();
            cancelAnimationFrame(frame);
        };
    }, [playing, line, moveCursor]);

    const showOverview = () => {
        setPlaying(false);
        mapRef.current?.fitBounds(boundsOf(line), { ...OVERVIEW, padding: 48, duration: 1400 });
    };

    const here = positionAt(line, metres);

    return (
        <div className="flex flex-col gap-4">
            <div className="relative h-[70vh] max-h-[720px] min-h-[420px] overflow-hidden bg-ink-soft">
                <div ref={containerRef} className="h-full w-full" />

                {status !== 'ready' && (
                    <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-lg text-paper-dim">
                        {status === 'loading'
                            ? 'Chargement de la carte…'
                            : 'La carte 3D n’est pas disponible sur cet appareil. Le profil du parcours reste visible ci-dessous.'}
                    </p>
                )}

                {status === 'ready' && (
                    <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                        {canAnimate && (
                            <button
                                type="button"
                                onClick={() => setPlaying(!playing)}
                                className="display min-h-11 bg-ink px-4 text-lg text-paper shadow-lg hover:bg-brand"
                            >
                                {playing
                                    ? 'Mettre en pause'
                                    : metres > 0
                                      ? 'Reprendre le survol'
                                      : 'Survoler le parcours'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={showOverview}
                            className="display min-h-11 bg-paper px-4 text-lg text-ink shadow-lg hover:bg-white"
                        >
                            Vue d’ensemble
                        </button>
                    </div>
                )}
            </div>

            <ElevationProfile
                line={line}
                course={course}
                color={color}
                metres={metres}
                onSeek={(target) => {
                    setPlaying(false);
                    moveCursor(target);
                }}
            />

            <p className="text-paper-dim" aria-live="off">
                Kilomètre {formatKilometres(metres)} · {Math.round(here.elevation)} m d’altitude
            </p>
        </div>
    );
}

interface ProfileProps {
    line: CourseLine;
    course: Course;
    color: string;
    metres: number;
    onSeek: (metres: number) => void;
}

const PROFILE = { width: 1000, height: 180, top: 14 };

function ElevationProfile({ line, course, color, metres, onSeek }: ProfileProps) {
    const area = useMemo(() => {
        const range = Math.max(course.max_elevation_m - course.min_elevation_m, 1);
        const x = (distance: number) => (distance / line.total) * PROFILE.width;
        const y = (elevation: number) =>
            PROFILE.height - ((elevation - course.min_elevation_m) / range) * (PROFILE.height - PROFILE.top);
        const ridge = line.points
            .map((point, index) => `L${x(line.distances[index]).toFixed(1)},${y(point[2]).toFixed(1)}`)
            .join(' ');

        return `M0,${PROFILE.height} ${ridge} L${PROFILE.width},${PROFILE.height} Z`;
    }, [line, course]);

    const cursorX = (metres / line.total) * PROFILE.width;

    return (
        <div className="relative border border-ink-line bg-ink-soft">
            <svg
                viewBox={`0 0 ${PROFILE.width} ${PROFILE.height}`}
                preserveAspectRatio="none"
                role="img"
                aria-label={`Profil d’altitude : de ${Math.round(course.min_elevation_m)} à ${Math.round(course.max_elevation_m)} mètres, ${Math.round(course.elevation_gain_m)} mètres de dénivelé positif.`}
                className="block h-36 w-full"
            >
                <path
                    d={area}
                    fill={color}
                    fillOpacity="0.55"
                    stroke={color}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                />
                <line
                    x1={cursorX}
                    x2={cursorX}
                    y1="0"
                    y2={PROFILE.height}
                    stroke="#ffffff"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            <input
                type="range"
                min={0}
                max={Math.round(line.total)}
                step={10}
                value={Math.round(metres)}
                onChange={(event) => onSeek(Number(event.target.value))}
                aria-label="Position sur le parcours"
                aria-valuetext={`Kilomètre ${formatKilometres(metres)}`}
                className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />

            <p className="pointer-events-none absolute top-2 left-3 text-sm text-paper-dim">
                {Math.round(course.max_elevation_m)} m
            </p>
            <p className="pointer-events-none absolute bottom-2 left-3 text-sm text-paper-dim">
                {Math.round(course.min_elevation_m)} m
            </p>
        </div>
    );
}

const KM_MARK =
    'flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-ink shadow ring-2 ring-ink/60';
const END_MARK = 'bg-ink px-2 py-1 text-xs font-bold tracking-wider text-white uppercase shadow-lg';
const CURSOR_MARK = 'h-5 w-5 rounded-full border-[3px] border-white shadow-lg';

function label(text: string, className: string) {
    const element = document.createElement('div');

    element.className = className;
    element.textContent = text;

    return element;
}

function courseEnds(line: CourseLine) {
    const start = positionAt(line, 0).position;
    const finish = positionAt(line, line.total).position;
    const isLoop = measure([line.points[0], line.points[line.points.length - 1]]).total < LOOP_GAP_METRES;

    return isLoop
        ? [{ text: 'Départ · Arrivée', position: start }]
        : [
              { text: 'Départ', position: start },
              { text: 'Arrivée', position: finish },
          ];
}

function boundsOf(line: CourseLine): [LngLat, LngLat] {
    const lons = line.points.map((point) => point[0]);
    const lats = line.points.map((point) => point[1]);

    return [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
    ];
}

function headingAt(line: CourseLine, metres: number) {
    const ahead = Math.min(line.total, metres + FLIGHT.lookAheadMetres);
    const behind = Math.max(0, ahead - FLIGHT.lookAheadMetres);

    return bearingBetween(positionAt(line, behind).position, positionAt(line, ahead).position);
}

/** About nine seconds per kilometre, so a 5 km takes under a minute and an 18 km stays watchable. */
function flightSeconds(totalMetres: number) {
    return Math.min(Math.max((totalMetres / 1000) * 9, 30), 120);
}

function formatKilometres(metres: number) {
    return (metres / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
