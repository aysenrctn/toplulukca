"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { LAST_ADMIN_TEXT, PERMISSIONS, lastAdminBlock, type LastAdminBlock } from "@/lib/admin";
import type { Admin, Member, Permission } from "@/lib/admin-types";
import { isApiError, type ApiErrorCode } from "@/lib/api-errors";
import { fullDate } from "@/lib/format";
import {
  changePermissions,
  loadAdmins,
  loadCandidates,
  makeAdmin,
  stepDown,
  type AdminRoster,
} from "@/lib/manage";
import { useLoad } from "@/lib/use-load";
import { cx } from "../ui";
import { ActionError, useAction } from "../use-action";
import { useCommunity, usePanel, useReloadManaged, useSlug } from "./store";
import {
  Avatar,
  Confirm,
  LoadFailed,
  PageHead,
  Panel,
  SelectField,
  Skeletons,
  Table,
  btn,
  focusFirst,
  td,
  useNotice,
} from "./ui";

/*
  Yöneticiler (plan 3.4): her yönetici görür, değiştirmek ADMINS izni ister. Kurallar:
  kimse kendisinde olmayan izni veremez; izni veren geri alır, veren artık yönetici değilse ADMINS izni olan (karar #21); bütün izinleri alınan üyeliğe döner.
  Herkes kendi izinlerini ve yöneticiliğini bırakabilir (izin gerekmez); son yönetici kuralı bunu sınırlar (lastAdminBlock).
*/
export function LiveAdmins() {
  const { community } = usePanel();
  const { slug } = community;
  const router = useRouter();
  const reloadManaged = useReloadManaged();
  const { data, error, retry, reload } = useLoad(slug, loadAdmins);

  const save: SaveAdmin = async (admin, wanted) => {
    const self = admin.id === data?.me;
    const isNew = !data?.admins.some((a) => a.id === admin.id);
    try {
      if (isNew) await makeAdmin(slug, admin.id, wanted);
      else if (self && !wanted.length) {
        await stepDown(slug);
        // Panel artık bu kişiye kapalı. Pasif topluluğun sayfası da açılmaz.
        router.replace(community.inactive ? "/hesabim" : `/k/${slug}`);
        return;
      } else await changePermissions(slug, admin, wanted);
    } catch (e) {
      // İzinler bu sırada değişmiş ya da işlem yarım kalmış olabilir: ekrandaki liste tazelenir.
      const fresh = await reload().catch(() => null);
      void reloadManaged().catch(() => {});
      if (fresh && isNew && isApiError(e, "NOT_FOUND")) return `${admin.fullName} artık bu topluluğun üyesi değil.`;
      if (fresh && isNew && isApiError(e, "MEMBERSHIP_ALREADY_ADMIN")) return `${admin.fullName} zaten yönetici yapılmış.`;
      if (fresh && !isNew && !fresh.admins.some((a) => a.id === admin.id)) return removedText(admin);
      throw e;
    }
    // İşlem oldu; liste okunamazsa hata listenin yerinde görünür.
    const fresh = await reload().catch(retry);
    if (self) await reloadManaged().catch(() => {});
    // İzni kalacaktı ama listede yok: bu sırada başkası çıkarmış.
    if (fresh && wanted.length && !fresh.admins.some((a) => a.id === admin.id)) return removedText(admin);
  };

  if (!data)
    return (
      <>
        <PageHead title="Yöneticiler" />
        {error ? <LoadFailed error={error} onRetry={retry} /> : <Skeletons label="Yöneticiler yükleniyor" />}
      </>
    );
  return <AdminsView roster={data} slug={slug} Candidates={LiveCandidates} onSave={save} />;
}

const removedText = (admin: Admin) => `${admin.fullName} artık yönetici değil. Listeyi güncelledik.`;

function LiveCandidates({ children }: CandidatesProps) {
  const { data, error, retry } = useLoad(useSlug(), loadCandidates);
  if (error) return <LoadFailed error={error} onRetry={retry} />;
  return data ? children(data) : <Skeletons label="Üyeler yükleniyor" />;
}

/* Tasarım incelemesi: örnek veri */
export function Admins() {
  const { community, update } = useCommunity();
  const { admins, me, slug } = community;
  const save: SaveAdmin = async (admin, wanted) => {
    const kept = admin.grants.filter((g) => wanted.includes(g.permission));
    const added = wanted
      .filter((p) => !admin.grants.some((g) => g.permission === p))
      .map((permission) => ({ permission, grantedBy: me }));
    const grants = [...kept, ...added];
    update((c) => ({
      ...(admin.id === me && { permissions: grants.map((g) => g.permission) }),
      admins: !c.admins.some((a) => a.id === admin.id)
        ? [...c.admins, { ...admin, grants }]
        : grants.length
          ? c.admins.map((a) => (a.id === admin.id ? { ...a, grants } : a))
          : c.admins.filter((a) => a.id !== admin.id),
      members: c.members.map((m) => (m.id === admin.id ? { ...m, role: grants.length ? "ADMIN" : "MEMBER" } : m)),
    }));
  };
  return <AdminsView roster={{ admins, me }} slug={slug} Candidates={SampleCandidates} onSave={save} />;
}

function SampleCandidates({ children }: CandidatesProps) {
  const { community } = useCommunity();
  return children(
    community.members
      .filter((m) => m.role === "MEMBER")
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr")),
  );
}

/** Listeyi güncel hâle getirir. Sonuç beklenenden farklıysa onu anlatan cümleyi döner; başarısızsa ApiError fırlatır. */
type SaveAdmin = (admin: Admin, wanted: Permission[]) => Promise<string | void>;
type CandidatesProps = { children: (members: Member[]) => ReactNode };

function AdminsView({
  roster,
  slug,
  Candidates,
  onSave,
}: {
  roster: AdminRoster;
  slug: string;
  /** Yönetici yapılabilecek üyeleri yalnızca form açılınca okur */
  Candidates: ComponentType<CandidatesProps>;
  onSave: SaveAdmin;
}) {
  const { admins, me } = roster;
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const manage = permissionsOf(roster).includes("ADMINS");
  const block = lastAdminBlock(admins, me);
  const nameOf = (id: string | null) =>
    id === null ? "platform" : id === me ? "sen" : (admins.find((a) => a.id === id)?.fullName ?? "eski yönetici");

  const save = async (admin: Admin, wanted: Permission[]) => {
    const isNew = !admins.some((a) => a.id === admin.id);
    const self = admin.id === me;
    const other = await onSave(admin, wanted);
    setEditing(null);
    setNotice(
      other ||
        (isNew
          ? `${admin.fullName} artık yönetici.`
          : self
            ? wanted.length
              ? "İzinlerin güncellendi."
              : (
                  <>
                    Yöneticilikten çıktın, üye olarak kaldın.{" "}
                    <Link href={`/k/${slug}`} className="text-ink underline underline-offset-4">
                      Topluluk sayfasına dön
                    </Link>
                  </>
                )
            : wanted.length
              ? `${admin.fullName} için izinler güncellendi.`
              : `${admin.fullName} yöneticilikten çıktı, üye olarak kaldı.`),
    );
  };

  const edit = (id: string) => {
    setNotice("");
    setEditing(id);
  };
  const edited = admins.find((a) => a.id === editing);

  return (
    <>
      <PageHead title="Yöneticiler">
        {manage && editing === null && (
          <button type="button" onClick={() => edit("yeni")} className={btn("main")}>
            Yönetici ekle
          </button>
        )}
      </PageHead>
      {notice}
      {editing === "yeni" ? (
        <Panel className="max-w-3xl">
          <Candidates>
            {(members) => (
              <NewAdmin roster={roster} members={members} onClose={() => setEditing(null)} onSave={save} />
            )}
          </Candidates>
        </Panel>
      ) : edited?.id === me ? (
        <Panel className="max-w-3xl">
          <OwnForm key={edited.id} admin={edited} block={block} onClose={() => setEditing(null)} onSave={save} />
        </Panel>
      ) : edited ? (
        <Panel className="max-w-3xl">
          <PermissionForm
            key={edited.id}
            roster={roster}
            admin={edited}
            nameOf={nameOf}
            onClose={() => setEditing(null)}
            onSave={save}
          />
        </Panel>
      ) : (
        <>
          <Table label="Yöneticiler ve izinleri" head={["Ad", ...PERMISSIONS.map((p) => p.label), ""]}>
            {admins.map((a) => (
              <tr key={a.id}>
                <td className={cx(td, "font-medium whitespace-nowrap")}>
                  <span className="flex items-center gap-3">
                    <Avatar name={a.fullName} />
                    <span>
                      {a.fullName}
                      {a.id === me && <span className="font-normal text-muted"> (sen)</span>}
                    </span>
                  </span>
                </td>
                {PERMISSIONS.map((p) => {
                  const g = a.grants.find((x) => x.permission === p.key);
                  return (
                    <td key={p.key} className={cx(td, "whitespace-nowrap")}>
                      {g ? (
                        <>
                          Var<span className="block text-muted">Veren: {nameOf(g.grantedBy)}</span>
                        </>
                      ) : (
                        <span className="text-muted">Yok</span>
                      )}
                    </td>
                  );
                })}
                {/* Kendi satırını her yönetici açar (izin bırakma, yöneticilikten çıkma); başkasınınkini ADMINS izni olan */}
                <td className={td}>
                  {(a.id === me || manage) && (
                    <button type="button" onClick={() => edit(a.id)} className={cx(btn("quiet"), "-my-2.5")}>
                      Değiştir
                      <span className="sr-only">: {a.id === me ? "senin izinlerin" : a.fullName}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <p className="mt-4 max-w-prose text-sm text-ink-2">
            Bir izni yalnızca veren kişi geri alabilir; o kişi artık yönetici değilse “Yöneticiler” izni olan herkes geri
            alabilir. Platformun verdiği izinleri platform yöneticisi değiştirir.
          </p>
        </>
      )}
    </>
  );
}

/* Oturumdaki kişinin izinleri, listenin son hâlinden */
const permissionsOf = ({ admins, me }: AdminRoster) =>
  admins.find((a) => a.id === me)?.grants.map((g) => g.permission) ?? [];

/* Bu kodların genel metni isteği yapan kişiye yazılmıştır; burada söz konusu olan başkasıdır. */
const SAVE_ERRORS: Partial<Record<ApiErrorCode, string>> = {
  EMAIL_NOT_VERIFIED: "Bu üye e-posta adresini henüz doğrulamamış. Doğruladıktan sonra yönetici yapabilirsin.",
  PERMISSION_NOT_GRANTABLE: "İzinler bu sırada değişmiş, bu değişikliği artık yapamazsın. Listeyi güncelledik.",
};

function SaveError({ error }: { error: unknown }) {
  return <ActionError error={error} text={isApiError(error) ? SAVE_ERRORS[error.code] : undefined} />;
}

function FormButtons({
  submit,
  busy,
  disabled,
  onClose,
}: {
  submit: string;
  busy: boolean;
  disabled?: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex gap-3">
      <button type="submit" disabled={disabled} aria-disabled={busy} aria-busy={busy} className={btn("main")}>
        {busy ? "Gönderiliyor…" : submit}
      </button>
      <button type="button" onClick={busy ? undefined : onClose} aria-disabled={busy} className={btn()}>
        Vazgeç
      </button>
    </div>
  );
}

function PermissionList({
  roster,
  admin,
  wanted,
  setWanted,
  nameOf,
}: {
  roster: AdminRoster;
  admin?: Admin;
  wanted: Permission[];
  setWanted: (p: Permission[]) => void;
  nameOf?: (id: string | null) => string;
}) {
  const mine = permissionsOf(roster);
  return (
    <fieldset>
      <legend className="text-sm font-medium">İzinler</legend>
      <div className="mt-2 divide-y divide-line-2 border-y border-line-2">
        {PERMISSIONS.map((p) => {
          const given = admin?.grants.find((g) => g.permission === p.key);
          // Veren ayrıldıysa izin sahipsiz kalmaz; bu formu açan zaten ADMINS iznine sahiptir.
          const orphan = !!given?.grantedBy && !roster.admins.some((a) => a.id === given.grantedBy);
          // Verilmişse yalnızca veren geri alır; verilmemişse yalnızca o izne sahip olan verir.
          const locked = given ? given.grantedBy !== roster.me && !orphan : !mine.includes(p.key);
          const note = !locked
            ? orphan
              ? `${p.does}. Veren kişi artık yönetici değil, sen geri alabilirsin.`
              : p.does
            : given
              ? `${given.grantedBy === null ? "Platform" : nameOf?.(given.grantedBy)} verdi, sen geri alamazsın.`
              : "Sende olmadığı için veremezsin.";
          return (
            <label key={p.key} className={cx("flex min-h-14 items-center gap-3.5 py-2", locked && "text-muted")}>
              <input
                type="checkbox"
                disabled={locked}
                checked={wanted.includes(p.key)}
                onChange={(e) => setWanted(e.target.checked ? [...wanted, p.key] : wanted.filter((x) => x !== p.key))}
                className="size-4.5 shrink-0 accent-berry"
              />
              <span>
                <span className="block font-medium">{p.label}</span>
                <span className={cx("block text-sm", !locked && "text-ink-2")}>{note}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function PermissionForm({
  roster,
  admin,
  nameOf,
  onClose,
  onSave,
}: {
  roster: AdminRoster;
  admin: Admin;
  nameOf: (id: string | null) => string;
  onClose: () => void;
  onSave: (a: Admin, p: Permission[]) => Promise<void>;
}) {
  const before = admin.grants.map((g) => g.permission);
  const [wanted, setWanted] = useState(before);
  const same = wanted.length === before.length && wanted.every((p) => before.includes(p));
  const { busy, error, start } = useAction(() => onSave(admin, wanted));
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <h2 className="text-lg font-semibold tracking-normal">{admin.fullName}</h2>
      <PermissionList roster={roster} admin={admin} wanted={wanted} setWanted={setWanted} nameOf={nameOf} />
      {!wanted.length && <p>Hiç izni kalmayan kişi yöneticilikten çıkar, üye olarak kalır.</p>}
      <SaveError error={error} />
      <FormButtons submit="Kaydet" busy={busy} disabled={same} onClose={onClose} />
    </form>
  );
}

/*
  Kendi izinlerin: yalnızca bırakılır, eklenmez. Son yönetici kuralına takılan işlem düğmeye basılmadan
  nedeniyle anlatılır (backend LAST_ADMIN_CANNOT_LEAVE / LAST_ADMIN_MANAGER).
*/
function OwnForm({
  admin,
  block,
  onClose,
  onSave,
}: {
  admin: Admin;
  block: LastAdminBlock | null;
  onClose: () => void;
  onSave: (a: Admin, p: Permission[]) => Promise<void>;
}) {
  const before = admin.grants.map((g) => g.permission);
  const text = block && LAST_ADMIN_TEXT[block];
  const [picked, setWanted] = useState(before);
  // Kural sonradan devreye girdiyse (başka yönetici ayrıldı) bırakılmak istenen izin de yerinde kalır.
  const wanted = PERMISSIONS.map((p) => p.key).filter(
    (p) => before.includes(p) && (picked.includes(p) || (p === "ADMINS" && !!text)),
  );
  const [asking, setLeaving] = useState(false);
  const leaving = asking && !text;
  const save = useAction(() => onSave(admin, wanted));
  const leave = useAction(() => onSave(admin, []));
  // Son yönetici kuralı zaten yerinde anlatılıyor; aynı hata ikinci kez yazılmaz.
  const shown = (error: unknown) => (text && isApiError(error, "LAST_ADMIN_MANAGER") ? null : error);
  // Onaydan vazgeçince odak "Yöneticilikten çık" düğmesine döner
  const leaveButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!leaving && refocus.current) leaveButton.current?.focus();
    refocus.current = false;
  }, [leaving]);
  const same = wanted.length === before.length && wanted.every((p) => before.includes(p));
  return (
    <div className="space-y-8">
      {/* Onay açıkken form gizlenir: ekranda tek dolu düğme kalır, iki işlem karışmaz */}
      {!leaving && (
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            // Bütün izinleri bırakmak yöneticilikten çıkmaktır: geri alınamaz, önce yerinde onay
            if (!wanted.length) setLeaving(true);
            else void save.start();
          }}
        >
          <div>
            <h2 className="text-lg font-semibold tracking-normal">Senin izinlerin</h2>
            <p className="mt-1 text-sm text-ink-2">
              İzinlerini bırakabilirsin. Yeni bir izni ancak o izne sahip başka bir yönetici verebilir.
            </p>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">İzinler</legend>
            <div className="mt-2 divide-y divide-line-2 border-y border-line-2">
              {PERMISSIONS.filter((p) => before.includes(p.key)).map((p) => {
                // Topluluk yönetici atayamaz hâle gelmesin: izin son sahibinden alınamaz (plan 3.4)
                const locked = p.key === "ADMINS" && !!text;
                return (
                  <label key={p.key} className="flex min-h-14 items-center gap-3.5 py-2">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={wanted.includes(p.key)}
                      onChange={(e) =>
                        setWanted(e.target.checked ? [...wanted, p.key] : wanted.filter((x) => x !== p.key))
                      }
                      className="size-4.5 shrink-0 accent-berry"
                    />
                    <span>
                      <span className="block font-medium">{p.label}</span>
                      <span className="block text-sm text-ink-2">{locked ? text.keep : p.does}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {!wanted.length && <p>Hiç iznin kalmazsa yöneticilikten çıkarsın, üye olarak kalırsın.</p>}
          <SaveError error={shown(save.error)} />
          <FormButtons submit="Kaydet" busy={save.busy} disabled={same} onClose={onClose} />
        </form>
      )}

      <div className={cx(!leaving && "border-t border-line-2 pt-6")}>
        {text ? (
          <>
            <p className="font-medium">Yöneticilikten şu an çıkamazsın</p>
            <p className="mt-1 max-w-prose text-sm text-ink-2">{text.stepDown}</p>
          </>
        ) : leaving ? (
          <Confirm
            question="Yöneticilikten çıkmak istiyor musun?"
            detail="Bütün izinlerin bırakılır, üye olarak kalırsın. Yeniden yönetici olman için başka bir yöneticinin seni ataması gerekir."
            yes="Yöneticilikten çık"
            busy={leave.busy}
            onNo={() => {
              leave.clearError();
              refocus.current = true;
              setLeaving(false);
            }}
            onYes={leave.start}
          />
        ) : (
          <button ref={leaveButton} type="button" onClick={() => !save.busy && setLeaving(true)} className={btn("quiet")}>
            Yöneticilikten çık
          </button>
        )}
        <SaveError error={shown(leave.error)} />
      </div>
    </div>
  );
}

function NewAdmin({
  roster,
  members,
  onClose,
  onSave,
}: {
  roster: AdminRoster;
  members: Member[];
  onClose: () => void;
  onSave: (a: Admin, p: Permission[]) => Promise<void>;
}) {
  const [id, setId] = useState("");
  const [wanted, setWanted] = useState<Permission[]>([]);
  const [tried, setTried] = useState(false);
  const member = members.find((m) => m.id === id);
  const { busy, error, start } = useAction(async () => {
    if (member) await onSave({ id: member.id, fullName: member.fullName, grants: [] }, wanted);
  });
  if (!members.length)
    return (
      <>
        <p className="text-ink-2">Toplulukta yönetici yapılabilecek başka üye yok.</p>
        <button type="button" onClick={onClose} className={cx(btn(), "mt-5")}>
          Geri dön
        </button>
      </>
    );
  // Adaşlar katılma tarihiyle ayırt edilir.
  const names = members.map((m) => m.fullName);
  const twins = new Set(names.filter((n, i) => names.indexOf(n) !== i));
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setTried(true);
        if (!member) focusFirst(e.currentTarget, ["member"]);
        else if (wanted.length) void start();
      }}
    >
      <SelectField
        name="member"
        label="Üye"
        hint="Yalnızca topluluğun üyeleri yönetici olabilir."
        error={tried && !member ? "Bir üye seç." : undefined}
        autoFocus
        value={id}
        onChange={(e) => setId(e.target.value)}
        wrap="sm:max-w-xs"
      >
        <option value="" disabled>
          Seç
        </option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.fullName}
            {twins.has(m.fullName) && ` (${fullDate(m.joinedAt)} tarihinde katıldı)`}
          </option>
        ))}
      </SelectField>
      <PermissionList roster={roster} wanted={wanted} setWanted={setWanted} />
      {tried && !wanted.length && (
        <p role="alert" className="text-sm font-medium text-no">
          En az bir izin seç.
        </p>
      )}
      <SaveError error={error} />
      <FormButtons submit="Yönetici yap" busy={busy} onClose={onClose} />
    </form>
  );
}
