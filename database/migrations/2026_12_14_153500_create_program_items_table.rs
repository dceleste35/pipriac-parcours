use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("program_items", |table| {
            table.id();
            table.string("day");
            table.string("starts_at");
            table.string("title");
            table.text("description").nullable();
            table.foreign_id("race_id").nullable().constrained().null_on_delete();
            table.integer("position").default(0);
            table.timestamps();

            table.index(["day", "starts_at"]);
        })
        .await
}
