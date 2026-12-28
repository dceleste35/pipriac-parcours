use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("races", |table| {
            table.boolean("course_visible").default(false);
        })
        .await
}
