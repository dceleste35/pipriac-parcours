use laravel::model::update;

use crate::models::Race;
use crate::support::{Course, CourseError};

/// Reads a GPX file and makes it the race's course, replacing the previous one.
pub async fn attach_course(mut race: Race, gpx: &str) -> laravel::Result<Result<Race, CourseError>> {
    let course = match Course::from_gpx(gpx) {
        Ok(course) => course,
        Err(error) => return Ok(Err(error)),
    };

    update!(race { course }).await?;

    Ok(Ok(race))
}
