use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("races", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("tagline");
            table.text("description");
            table.double("distance_km").nullable();
            table.string("day").nullable();
            table.string("start_time").nullable();
            table.string("price").nullable();
            table.string("record").nullable();
            table.string("color");
            table.string("logo_path").nullable();
            table.string("registration_url").nullable();
            table.string("gpx_path").nullable();
            table.jsonb("course").nullable();
            table.integer("position").default(0);
            table.timestamps();
        })
        .await
}
