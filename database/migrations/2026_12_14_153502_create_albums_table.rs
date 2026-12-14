use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("albums", |table| {
            table.id();
            table.string("title");
            table.integer("year");
            table.string("url").nullable();
            table.string("cover_path").nullable();
            table.string("credit").nullable();
            table.integer("position").default(0);
            table.timestamps();
        })
        .await
}
