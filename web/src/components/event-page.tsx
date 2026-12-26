"use client";

import { notFound } from "next/navigation";
import { useEffect, useState } from "react";
import { EventSkeleton } from "./event-skeleton";
import { EventView, type EventActions } from "./event-view";
import { LoadError } from "./load-state";
import { PreviewSwitch } from "./preview-switch";
import { useSession } from "./session";
import { ApiError, isApiError } from "@/lib/api-errors";
import { cancelRegistration, isOutdated, loadEvent, registerToEvent, type BlockedReason } from "@/lib/event-api";
import { eventPhase } from "@/lib/events";
import type { Event, EventClub } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";

/*
  Etkinlik sayfası. Etkinlik ve kişinin kaydı tarayıcıda okunur (GET /events/:slug);
  kişiye özel yer ve bağlantı statik HTML'e girmez.
*/
export function LiveEventPage({ slug }: { slug: string }) {
  const { status, user } = useSession();
  // Hesap değişince (çıkış ya da başka kişinin girişi) sayfa baştan okunur: önceki kişinin kaydı ve bağlantısı bellekte
  // de kalmaz. Oturum okunurken ya da okunamadığında kim olduğu bilinmez, eldeki sayfa korunur.
  const [owner, setOwner] = useState<string | null>(null);
  const [visit, setVisit] = useState(0);
  const current = user?.email ?? (status === "visitor" ? null : owner);
  if (current !== owner) {
    setOwner(current);
    if (owner) setVisit(visit + 1);
  }
  return <LiveEvent key={visit} slug={slug} />;
}

function LiveEvent({ slug }: { slug: string }) {
  const { user } = useSession();
  const { data: page, error, retry, reload, update } = useLoad(slug, loadEvent);

  // Sayfa statik olduğu için etkinliğin adı sekmeye veri gelince yazılır.
  const title = page?.event.title;
  useEffect(() => {
    if (title) document.title = `${title} · Toplulukça`;
  }, [title]);

  // Sayfa açıkken giriş yapıldıysa ya da e-posta başka sekmede doğrulandıysa kişinin durumu yeniden sorulur.
  const stale = page !== undefined && isOutdated(page.blocked, user);
  useEffect(() => {
    if (stale) reload().catch(() => {});
  }, [stale, reload]);

  if (isApiError(error, "NOT_FOUND")) notFound();
  if (error)
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <LoadError title="Etkinlik sayfası açılamadı" error={error} onRetry={retry} />
      </main>
    );
  if (!page) return <EventSkeleton />;

  const actions: EventActions = {
    register: async () => {
      try {
        const next = await registerToEvent(slug);
        update(() => next);
      } catch (e) {
        // Yer dolmuş, kayıt kapanmış ya da başka sekmede kayıt olunmuş olabilir: düğme güncel duruma dönsün.
        if (e instanceof ApiError && [403, 404, 409].includes(e.status)) await reload().catch(() => {});
        throw e;
      }
    },
    cancel: () =>
      cancelRegistration(slug, reload, () =>
        update((p) => ({
          ...p,
          blocked: p.blocked === "ALREADY_REGISTERED" ? null : p.blocked,
          event: { ...p.event, registration: "none", onlineUrl: undefined },
        })),
      ),
  };
  return <EventView page={page} actions={actions} />;
}

type Preview = "open" | "registered" | "full" | "closed" | "past" | "cancelled";

const FORCED: Partial<Record<Preview, BlockedReason>> = {
  full: "EVENT_FULL",
  closed: "REGISTRATION_CLOSED",
  past: "EVENT_PAST",
  cancelled: "EVENT_CANCELLED",
};

const PHASE = { cancelled: "EVENT_CANCELLED", past: "EVENT_PAST", closed: "REGISTRATION_CLOSED", open: null } as const;

/* Tasarım incelemesi (config/preview.ts): örnek veri, istek atılmaz, durum yalnızca bu sayfada değişir */
export function SampleEventPage({ event: sample, club, isMember }: { event: Event; club: EventClub; isMember: boolean }) {
  const { loggedIn, user } = useSession();
  const [registered, setRegistered] = useState(sample.registration === "registered");
  const [preview, setPreview] = useState<Preview | null>(null);

  const phase = PHASE[eventPhase(sample, TODAY)];
  // Backend'in hesapladığı sıranın örneği (plan 14.2)
  const blocked: BlockedReason | null =
    (preview ? (FORCED[preview] ?? null) : phase) ??
    (!loggedIn
      ? "LOGIN_REQUIRED"
      : registered
        ? "ALREADY_REGISTERED"
        : !user?.emailVerified
          ? "EMAIL_NOT_VERIFIED"
          : sample.membersOnly && !isMember
            ? "MEMBERS_ONLY"
            : sample.left === 0
              ? "EVENT_FULL"
              : null);
  const event: Event = {
    ...sample,
    registration: registered && preview !== "full" ? "registered" : "none",
    left: preview === "full" ? 0 : sample.left,
  };
  const pause = () => new Promise((r) => setTimeout(r, 600));
  const change = async (next: boolean) => {
    await pause();
    setRegistered(next);
    setPreview((p) => (p === "closed" ? p : null));
  };
  const actions: EventActions = {
    register: () => change(true),
    cancel: async () => {
      await change(false);
      return "cancelled";
    },
  };

  return (
    <>
      <EventView page={{ event, club, blocked, ongoing: false }} actions={actions} />
      <PreviewSwitch<Preview>
        value={preview ?? (registered ? "registered" : "open")}
        onChange={(v) => {
          setPreview(v);
          if (v === "open" || v === "registered") setRegistered(v === "registered");
        }}
        options={[
          { value: "open", label: "Kayıt açık" },
          ...(loggedIn ? [{ value: "registered" as const, label: "Kayıtlı" }] : []),
          { value: "full", label: "Doldu" },
          { value: "closed", label: "Kayıt kapandı" },
          { value: "past", label: "Sona erdi" },
          { value: "cancelled", label: "İptal" },
        ]}
      />
    </>
  );
}
