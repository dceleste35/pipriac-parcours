use std::path::PathBuf;

use laravel::console::{Console, command};

use crate::actions;
use crate::models::Race;

/// Read a GPX file and make it a race's course.
#[command("course:import")]
pub async fn import_course(
    /// The slug of the race, such as `color-run`.
    race: String,
    /// The GPX file to read.
    gpx: PathBuf,
    console: &mut Console,
) -> laravel::Result<u8> {
    let Some(race) = Race::query().filter(Race::slug.eq(&race)).first().await? else {
        console.error(format!("There is no race with the slug `{race}`."));

        return Ok(1);
    };

    let contents = tokio::fs::read_to_string(&gpx).await?;

    match actions::races::attach_course(race, &contents).await? {
        Ok(race) => {
            let course = race.course.expect("the course was just attached");

            console.success(format!(
                "{}: {} km, +{} m / -{} m, {} points.",
                race.name,
                course.distance_km,
                course.elevation_gain_m,
                course.elevation_loss_m,
                course.track.len(),
            ));

            Ok(0)
        }
        Err(error) => {
            console.error(format!("{} can't be used: {error}.", gpx.display()));

            Ok(1)
        }
    }
}
