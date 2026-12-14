use laravel::db;
use serde::{Deserialize, Serialize};

const EARTH_RADIUS_M: f64 = 6_371_008.8;
const SIMPLIFY_TOLERANCE_M: f64 = 1.5;
const CLIMB_THRESHOLD_M: f64 = 0.5;

/// A race course read from a GPX file, ready to store on a race and draw on the 3D map.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Json)]
pub struct Course {
    pub distance_km: f64,
    pub elevation_gain_m: f64,
    pub elevation_loss_m: f64,
    pub min_elevation_m: f64,
    pub max_elevation_m: f64,
    /// Longitude, latitude and elevation in metres, in running order.
    pub track: Vec<[f64; 3]>,
}

#[derive(Debug, PartialEq, thiserror::Error)]
pub enum CourseError {
    #[error("the file is not valid GPX")]
    InvalidXml,
    #[error("the GPX file has no track or route to follow")]
    Empty,
    #[error("a GPX point has a missing or invalid coordinate")]
    InvalidPoint,
}

impl Course {
    pub fn from_gpx(gpx: &str) -> Result<Self, CourseError> {
        let points = read_points(gpx)?;

        if points.len() < 2 {
            return Err(CourseError::Empty);
        }

        let distance_m: f64 = points.windows(2).map(|pair| pair[0].distance_to(pair[1])).sum();
        let (gain, loss) = climb(&points);
        let elevations = points.iter().map(|point| point.ele);

        Ok(Self {
            distance_km: round(distance_m / 1000.0, 3),
            elevation_gain_m: round(gain, 1),
            elevation_loss_m: round(loss, 1),
            min_elevation_m: round(elevations.clone().fold(f64::INFINITY, f64::min), 1),
            max_elevation_m: round(elevations.fold(f64::NEG_INFINITY, f64::max), 1),
            track: simplify(&points)
                .into_iter()
                .map(|point| [round(point.lon, 6), round(point.lat, 6), round(point.ele, 1)])
                .collect(),
        })
    }

    /// The shape of the course as `samples` points at even distances: metres east of the start, north of it
    /// and above the lowest point. Empty when the track covers no distance.
    pub fn outline(&self, samples: usize) -> Vec<[f64; 3]> {
        let points: Vec<Point> = self
            .track
            .iter()
            .map(|&[lon, lat, ele]| Point { lat, lon, ele })
            .collect();

        let mut travelled = vec![0.0];
        for pair in points.windows(2) {
            travelled.push(travelled[travelled.len() - 1] + pair[0].distance_to(pair[1]));
        }

        let total = travelled[travelled.len() - 1];

        if samples < 2 || total == 0.0 {
            return Vec::new();
        }

        let lowest = points.iter().map(|point| point.ele).fold(f64::INFINITY, f64::min);
        let mut next = 1;

        (0..samples)
            .map(|sample| {
                let target = total * sample as f64 / (samples - 1) as f64;

                while next < points.len() - 1 && travelled[next] < target {
                    next += 1;
                }

                let span = travelled[next] - travelled[next - 1];
                let ratio = if span == 0.0 {
                    0.0
                } else {
                    (target - travelled[next - 1]) / span
                };
                let here = points[next - 1].towards(points[next], ratio);
                let (east, north) = here.metres_from(points[0]);

                [round(east, 1), round(north, 1), round(here.ele - lowest, 1)]
            })
            .collect()
    }
}

#[derive(Clone, Copy, Debug)]
struct Point {
    lat: f64,
    lon: f64,
    ele: f64,
}

impl Point {
    fn distance_to(self, other: Point) -> f64 {
        let (lat_a, lat_b) = (self.lat.to_radians(), other.lat.to_radians());
        let half_lat = (lat_b - lat_a) / 2.0;
        let half_lon = (other.lon - self.lon).to_radians() / 2.0;
        let a = half_lat.sin().powi(2) + lat_a.cos() * lat_b.cos() * half_lon.sin().powi(2);

        2.0 * EARTH_RADIUS_M * a.sqrt().asin()
    }

    /// Metres east and north of `origin` on a flat map, which holds over the few kilometres of a course.
    fn metres_from(self, origin: Point) -> (f64, f64) {
        (
            (self.lon - origin.lon).to_radians() * origin.lat.to_radians().cos() * EARTH_RADIUS_M,
            (self.lat - origin.lat).to_radians() * EARTH_RADIUS_M,
        )
    }

    fn towards(self, other: Point, ratio: f64) -> Point {
        Point {
            lat: self.lat + (other.lat - self.lat) * ratio,
            lon: self.lon + (other.lon - self.lon) * ratio,
            ele: self.ele + (other.ele - self.ele) * ratio,
        }
    }
}

fn read_points(gpx: &str) -> Result<Vec<Point>, CourseError> {
    let document = roxmltree::Document::parse(gpx).map_err(|_| CourseError::InvalidXml)?;
    let named = |name: &'static str| {
        document
            .descendants()
            .filter(move |node| node.tag_name().name() == name)
    };

    // Garmin exports a course as a track, other tools as a route...
    let nodes: Vec<_> = match named("trkpt").next() {
        Some(_) => named("trkpt").collect(),
        None => named("rtept").collect(),
    };

    let mut points = Vec::with_capacity(nodes.len());

    for node in nodes {
        let lat = coordinate(&node, "lat", 90.0)?;
        let lon = coordinate(&node, "lon", 180.0)?;
        let elevation = node
            .children()
            .find(|child| child.tag_name().name() == "ele")
            .and_then(|child| child.text())
            .and_then(|text| text.trim().parse::<f64>().ok())
            .filter(|elevation| elevation.is_finite());

        points.push((lat, lon, elevation));
    }

    // A point without elevation takes the last known one, and leading gaps take the first known one.
    let first_known = points.iter().find_map(|(_, _, elevation)| *elevation).unwrap_or(0.0);
    let mut current = first_known;

    Ok(points
        .into_iter()
        .map(|(lat, lon, elevation)| {
            current = elevation.unwrap_or(current);
            Point { lat, lon, ele: current }
        })
        .collect())
}

fn coordinate(node: &roxmltree::Node<'_, '_>, name: &str, limit: f64) -> Result<f64, CourseError> {
    node.attribute(name)
        .and_then(|value| value.trim().parse::<f64>().ok())
        .filter(|value| value.is_finite() && value.abs() <= limit)
        .ok_or(CourseError::InvalidPoint)
}

/// Sums climbs and descents, ignoring wobbles smaller than the threshold so GPS noise doesn't add up.
fn climb(points: &[Point]) -> (f64, f64) {
    let mut anchor = points[0].ele;
    let (mut gain, mut loss) = (0.0, 0.0);

    for point in &points[1..] {
        let delta = point.ele - anchor;

        if delta.abs() < CLIMB_THRESHOLD_M {
            continue;
        }

        if delta > 0.0 {
            gain += delta;
        } else {
            loss -= delta;
        }
        anchor = point.ele;
    }

    (gain, loss)
}

/// Douglas-Peucker: keeps the points that shape the course and drops those within tolerance of a straight line.
fn simplify(points: &[Point]) -> Vec<Point> {
    let flat: Vec<(f64, f64)> = points.iter().map(|point| point.metres_from(points[0])).collect();

    let mut keep = vec![false; points.len()];
    keep[0] = true;
    keep[points.len() - 1] = true;

    let mut ranges = vec![(0, points.len() - 1)];

    while let Some((start, end)) = ranges.pop() {
        let farthest = (start + 1..end)
            .map(|index| (index, distance_to_segment(flat[index], flat[start], flat[end])))
            .max_by(|a, b| a.1.total_cmp(&b.1));

        if let Some((index, distance)) = farthest
            && distance > SIMPLIFY_TOLERANCE_M
        {
            keep[index] = true;
            ranges.push((start, index));
            ranges.push((index, end));
        }
    }

    points
        .iter()
        .zip(keep)
        .filter_map(|(point, kept)| kept.then_some(*point))
        .collect()
}

fn distance_to_segment(point: (f64, f64), start: (f64, f64), end: (f64, f64)) -> f64 {
    let (dx, dy) = (end.0 - start.0, end.1 - start.1);
    let length_squared = dx * dx + dy * dy;

    let along = if length_squared == 0.0 {
        0.0
    } else {
        (((point.0 - start.0) * dx + (point.1 - start.1) * dy) / length_squared).clamp(0.0, 1.0)
    };

    (point.0 - start.0 - along * dx).hypot(point.1 - start.1 - along * dy)
}

fn round(value: f64, decimals: i32) -> f64 {
    let factor = 10f64.powi(decimals);

    (value * factor).round() / factor
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gpx(points: &str) -> String {
        format!(
            r#"<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>{points}</trkseg></trk></gpx>"#
        )
    }

    #[test]
    fn it_measures_the_distance_along_the_track() {
        let course = Course::from_gpx(&gpx(r#"<trkpt lat="47.8000" lon="-1.9500"><ele>50</ele></trkpt>
               <trkpt lat="47.8010" lon="-1.9500"><ele>50</ele></trkpt>
               <trkpt lat="47.8020" lon="-1.9500"><ele>50</ele></trkpt>"#))
        .unwrap();

        assert!((course.distance_km - 0.222).abs() < 0.001, "got {}", course.distance_km);
    }

    #[test]
    fn it_ignores_elevation_noise_when_summing_the_climb() {
        let course = Course::from_gpx(&gpx(r#"<trkpt lat="47.800" lon="-1.950"><ele>10</ele></trkpt>
               <trkpt lat="47.801" lon="-1.950"><ele>10.4</ele></trkpt>
               <trkpt lat="47.802" lon="-1.951"><ele>15</ele></trkpt>
               <trkpt lat="47.803" lon="-1.950"><ele>12</ele></trkpt>"#))
        .unwrap();

        assert_eq!(course.elevation_gain_m, 5.0);
        assert_eq!(course.elevation_loss_m, 3.0);
        assert_eq!(course.min_elevation_m, 10.0);
        assert_eq!(course.max_elevation_m, 15.0);
    }

    #[test]
    fn it_drops_points_that_sit_on_a_straight_line() {
        let course = Course::from_gpx(&gpx(r#"<trkpt lat="47.800" lon="-1.950"><ele>50</ele></trkpt>
               <trkpt lat="47.801" lon="-1.950"><ele>50</ele></trkpt>
               <trkpt lat="47.802" lon="-1.950"><ele>50</ele></trkpt>
               <trkpt lat="47.802" lon="-1.940"><ele>50</ele></trkpt>"#))
        .unwrap();

        assert_eq!(
            course.track,
            vec![[-1.95, 47.8, 50.0], [-1.95, 47.802, 50.0], [-1.94, 47.802, 50.0]]
        );
    }

    #[test]
    fn it_carries_the_last_known_elevation_over_gaps() {
        let course = Course::from_gpx(&gpx(r#"<trkpt lat="47.800" lon="-1.950"></trkpt>
               <trkpt lat="47.801" lon="-1.951"><ele>42</ele></trkpt>
               <trkpt lat="47.802" lon="-1.950"></trkpt>"#))
        .unwrap();

        assert_eq!(
            course.track.iter().map(|point| point[2]).collect::<Vec<_>>(),
            vec![42.0, 42.0, 42.0]
        );
        assert_eq!(course.elevation_gain_m, 0.0);
    }

    #[test]
    fn it_outlines_the_course_at_even_distances_from_the_start() {
        let course = Course::from_gpx(&gpx(r#"<trkpt lat="47.800" lon="-1.950"><ele>50</ele></trkpt>
               <trkpt lat="47.802" lon="-1.950"><ele>58</ele></trkpt>
               <trkpt lat="47.802" lon="-1.947"><ele>54</ele></trkpt>"#))
        .unwrap();

        let outline = course.outline(3);
        let close = |point: [f64; 3], expected: [f64; 3]| point.iter().zip(expected).all(|(a, b)| (a - b).abs() < 0.3);

        assert_eq!(outline.len(), 3);
        assert_eq!(outline[0], [0.0, 0.0, 0.0]);
        // Halfway is just past the corner: 222 m north of the start, at the top of the climb.
        assert!(close(outline[1], [0.8, 222.4, 8.0]), "got {:?}", outline[1]);
        assert!(close(outline[2], [224.1, 222.4, 4.0]), "got {:?}", outline[2]);
    }

    #[test]
    fn it_has_no_outline_when_the_track_goes_nowhere() {
        let course = Course {
            distance_km: 0.0,
            elevation_gain_m: 0.0,
            elevation_loss_m: 0.0,
            min_elevation_m: 50.0,
            max_elevation_m: 50.0,
            track: vec![[-1.95, 47.8, 50.0], [-1.95, 47.8, 50.0]],
        };

        assert!(course.outline(64).is_empty());
    }

    #[test]
    fn it_reads_a_route_when_the_file_has_no_track() {
        let course = Course::from_gpx(
            r#"<gpx><rte><rtept lat="47.800" lon="-1.950"><ele>50</ele></rtept><rtept lat="47.801" lon="-1.950"><ele>51</ele></rtept></rte></gpx>"#,
        )
        .unwrap();

        assert_eq!(course.track.len(), 2);
    }

    #[test]
    fn it_rejects_files_it_cannot_follow() {
        assert_eq!(Course::from_gpx("not xml <"), Err(CourseError::InvalidXml));
        assert_eq!(Course::from_gpx("<gpx></gpx>"), Err(CourseError::Empty));
        assert_eq!(
            Course::from_gpx(&gpx(
                r#"<trkpt lat="47.8" lon="-1.95"/><trkpt lat="north" lon="-1.95"/>"#
            )),
            Err(CourseError::InvalidPoint)
        );
    }
}
