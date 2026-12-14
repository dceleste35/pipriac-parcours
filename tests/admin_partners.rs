use app::models::{Partner, PartnerKind, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_supported_cause_can_be_added_with_its_logo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;

    app.post("/admin/partners")
        .acting_as(&user)
        .form([
            ("kind", "supported"),
            ("name", "L’étoile de Marin"),
            ("description", "800 € remis en 2026."),
            ("url", ""),
        ])
        .attach("logo", Attachment::fake_image("logo.png", 64, 64))
        .await
        .assert_redirect_to("/admin/partners");

    let partner = Partner::query()
        .filter(Partner::name.eq("L’étoile de Marin"))
        .first_or_fail()
        .await?;
    assert_eq!(partner.kind, PartnerKind::Supported);
    assert_eq!(partner.url, None);
    disk.assert_exists(&partner.logo_path.expect("the logo was stored"))
        .await;

    Ok(())
}

#[laravel::test]
async fn a_partner_needs_a_name_a_kind_and_a_real_link(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/partners")
        .acting_as(&user)
        .from("/admin/partners/create")
        .form([("kind", "sponsor"), ("name", ""), ("url", "pas un lien")])
        .await
        .assert_redirect_back_with_errors(&["kind", "name", "url"]);

    app.assert_database_empty("partners").await;

    Ok(())
}

#[laravel::test]
async fn a_partner_can_be_updated_and_deleted(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    disk.put("partners/logo.png", "logo").await?;
    let partner = create!(Partner::factory() { logo_path: "partners/logo.png" }).await?;
    let address = format!("/admin/partners/{}", partner.id);

    app.get(format!("{address}/edit"))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/Partners/Form")
        .equals("partner.id", partner.id);

    app.put(&address)
        .acting_as(&user)
        .form([
            ("kind", "partner"),
            ("name", "Atelier Vélo"),
            ("url", "https://example.com"),
        ])
        .await
        .assert_redirect_to("/admin/partners");

    let updated = Partner::find_or_fail(partner.id).await?;
    assert_eq!(updated.name, "Atelier Vélo");
    assert_eq!(updated.logo_path.as_deref(), Some("partners/logo.png"));

    app.delete(&address)
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/partners");
    app.assert_model_missing(&partner).await;
    disk.assert_missing("partners/logo.png").await;

    Ok(())
}
