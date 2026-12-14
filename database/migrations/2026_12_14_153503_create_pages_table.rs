use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("pages", |table| {
            table.id();
            table.string("slug").unique();
            table.string("title");
            table.text("intro").nullable();
            table.text("body");
            table.timestamps();
        })
        .await
}
