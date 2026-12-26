import { useState } from "react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { command, supabase, roles, type Row } from "./api";
import { useQuery } from "./useQuery";
import { Heading, Loading, ErrorBox, Form } from "./UI";
import { f } from "./resources";
export function ProfilePage() {
  const { t } = useLanguage(),
    { profile, reload } = useAuth();
  const q = useQuery(async () => {
    const { data, error } = await supabase!
      .from("customers")
      .select("*")
      .eq("user_id", profile?.id)
      .single();
    if (error) throw error;
    return data;
  }, profile?.id);
  return (
    <>
      <Heading title="My profile" description={profile?.email} />
      <div className="p-card p-pad">
        {q.loading ? (
          <Loading />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : (
          <Form
            initial={q.data || {}}
            fields={[
              f("full_name", "Full name", "text", true),
              f("phone", "Phone"),
              f("address", "Address", "textarea"),
            ]}
            onSubmit={async (data, nonce) => {
              await command("profile_save", data, nonce);
              reload();
            }}
          />
        )}
        <p className="p-muted">
          {t(
            "For email changes or account closure, contact the agency so financial and document retention can be reviewed.",
          )}
        </p>
      </div>
    </>
  );
}
export function SettingsPage() {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const q = useQuery(async () => {
    const { data, error } = await supabase!
      .from("site_settings")
      .select("value")
      .eq("id", "public")
      .single();
    if (error) throw error;
    return data.value as Row;
  }, "settings");
  const [cleanup, setCleanup] = useState<Row | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const runCleanup = async (confirm = false) => {
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase!.functions.invoke(
        "cleanup-storage",
        { body: { confirm } },
      );
      if (error) throw error;
      setCleanup(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Heading title="Website & integrations" />
      <div className="p-card p-pad">
        {q.loading ? (
          <Loading />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : (
          <Form
            initial={q.data || {}}
            fields={[
              f("headline", "Homepage message"),
              f("headline_ur", "Homepage message in Urdu"),
              f("about", "Agency information", "textarea"),
              f("about_ur", "Agency information in Urdu", "textarea"),
              f("contact", "Contact person"),
              f("phone", "Phone"),
              f("whatsapp", "WhatsApp number"),
              f("address", "Address", "textarea"),
            ]}
            onSubmit={(data, nonce) => command("settings_save", data, nonce)}
          />
        )}
      </div>
      <section className="p-card p-pad">
        <h2>{t("Optional provider integrations")}</h2>
        <p>{t("INTEGRATION READY — PROVIDER CREDENTIALS REQUIRED")}</p>
        <p>
          {t(
            "WhatsApp Business API, SMS, external email, flight inventory, hotel inventory and online payments are not connected. Manual payments and booking requests work independently.",
          )}
        </p>
      </section>
      {roles.admin.includes(profile?.role) && (
        <section className="p-card p-pad">
          <h2>{t("Private storage cleanup")}</h2>
          <p>
            {t(
              "After a verified backup, remove archived documents older than 30 days and unfinished uploads older than 24 hours. This permanently removes the files, while audit records remain.",
            )}
          </p>
          <button disabled={busy} onClick={() => runCleanup()}>
            {t("Preview eligible files")}
          </button>
          {cleanup?.dry_run && (
            <div>
              <p>
                {t("Eligible files")}: {cleanup.eligible.length}
              </p>
              {cleanup.eligible.length > 0 && (
                <button
                  disabled={busy}
                  className="p-button danger"
                  onClick={() => {
                    if (
                      window.confirm(
                        t(
                          "Permanently delete these eligible files after backup?",
                        ),
                      )
                    )
                      runCleanup(true);
                  }}
                >
                  {t("Confirm permanent cleanup")}
                </button>
              )}
            </div>
          )}
          {cleanup?.deleted && (
            <p role="status">
              {t("Deleted")}: {cleanup.deleted.length} · {t("Retry required")}:{" "}
              {cleanup.failed.length}
            </p>
          )}
          <ErrorBox error={error} />
        </section>
      )}
    </>
  );
}
