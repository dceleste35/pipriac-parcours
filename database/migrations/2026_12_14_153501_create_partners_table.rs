use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("partners", |table| {
            table.id();
            table.string("kind");
            table.string("name");
            table.text("description").nullable();
            table.string("url").nullable();
            table.string("logo_path").nullable();
            table.integer("position").default(0);
            table.timestamps();

            table.index(["kind", "position"]);
        })
        .await
}
