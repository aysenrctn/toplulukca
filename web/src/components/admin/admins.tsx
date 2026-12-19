"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LAST_ADMIN_TEXT, PERMISSIONS, lastAdminBlock, type LastAdminBlock } from "@/lib/admin";
import type { Admin, Permission } from "@/lib/admin-types";
import { cx } from "../ui";
import { useCommunity } from "./store";
import { Avatar, Confirm, PageHead, Panel, SelectField, Table, btn, focusFirst, td, useNotice } from "./ui";

/*
  Yöneticiler (plan 3.4): her yönetici görür, değiştirmek ADMINS izni ister. Kurallar:
  kimse kendisinde olmayan izni veremez; izni veren geri alır, veren artık yönetici değilse ADMINS izni olan (karar #21); bütün izinleri alınan üyeliğe döner.
  Herkes kendi izinlerini ve yöneticiliğini bırakabilir (izin gerekmez); son yönetici kuralı bunu sınırlar (lastAdminBlock).
*/
export function Admins() {
  const { community, can, update } = useCommunity();
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const manage = can("ADMINS");
  const block = lastAdminBlock(community.admins, community.me);
  const nameOf = (id: string | null) =>
    id === null
      ? "platform"
      : id === community.me
        ? "sen"
        : (community.admins.find((a) => a.id === id)?.fullName ?? "eski yönetici");

  const save = (admin: Admin, wanted: Permission[]) => {
    const kept = admin.grants.filter((g) => wanted.includes(g.permission));
    const added = wanted
      .filter((p) => !admin.grants.some((g) => g.permission === p))
      .map((permission) => ({ permission, grantedBy: community.me }));
    const grants = [...kept, ...added];
    const isNew = !community.admins.some((a) => a.id === admin.id);
    const self = admin.id === community.me;
    update((c) => ({
      ...(self && { permissions: grants.map((g) => g.permission) }),
      admins: isNew
        ? [...c.admins, { ...admin, grants }]
        : grants.length
          ? c.admins.map((a) => (a.id === admin.id ? { ...a, grants } : a))
          : c.admins.filter((a) => a.id !== admin.id),
      members: c.members.map((m) => (m.id === admin.id ? { ...m, role: grants.length ? "ADMIN" : "MEMBER" } : m)),
    }));
    setEditing(null);
    setNotice(
      isNew
        ? `${admin.fullName} artık yönetici.`
        : self
          ? grants.length
            ? "İzinlerin güncellendi."
            : (
                <>
                  Yöneticilikten çıktın, üye olarak kaldın.{" "}
                  <Link href={`/k/${community.slug}`} className="text-ink underline underline-offset-4">
                    Topluluk sayfasına dön
                  </Link>
                </>
              )
          : grants.length
            ? `${admin.fullName} için izinler güncellendi.`
            : `${admin.fullName} yöneticilikten çıktı, üye olarak kaldı.`,
    );
  };

  const edit = (id: string) => {
    setNotice("");
    setEditing(id);
  };
  const edited = community.admins.find((a) => a.id === editing);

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
          <NewAdmin onClose={() => setEditing(null)} onSave={save} />
        </Panel>
      ) : edited?.id === community.me ? (
        <Panel className="max-w-3xl">
          <OwnForm key={edited.id} admin={edited} block={block} onClose={() => setEditing(null)} onSave={save} />
        </Panel>
      ) : edited ? (
        <Panel className="max-w-3xl">
          <PermissionForm
            key={edited.id}
            admin={edited}
            nameOf={nameOf}
            onClose={() => setEditing(null)}
            onSave={save}
          />
        </Panel>
      ) : (
        <>
          <Table label="Yöneticiler ve izinleri" head={["Ad", ...PERMISSIONS.map((p) => p.label), ""]}>
            {community.admins.map((a) => (
              <tr key={a.id}>
                <td className={cx(td, "font-medium whitespace-nowrap")}>
                  <span className="flex items-center gap-3">
                    <Avatar name={a.fullName} />
                    <span>
                      {a.fullName}
                      {a.id === community.me && <span className="font-normal text-muted"> (sen)</span>}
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
                  {(a.id === community.me || manage) && (
                    <button type="button" onClick={() => edit(a.id)} className={cx(btn("quiet"), "-my-2.5")}>
                      Değiştir
                      <span className="sr-only">: {a.id === community.me ? "senin izinlerin" : a.fullName}</span>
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

function PermissionList({
  admin,
  wanted,
  setWanted,
  nameOf,
}: {
  admin?: Admin;
  wanted: Permission[];
  setWanted: (p: Permission[]) => void;
  nameOf?: (id: string | null) => string;
}) {
  const { community, can } = useCommunity();
  return (
    <fieldset>
      <legend className="text-sm font-medium">İzinler</legend>
      <div className="mt-2 divide-y divide-line-2 border-y border-line-2">
        {PERMISSIONS.map((p) => {
          const given = admin?.grants.find((g) => g.permission === p.key);
          // Veren ayrıldıysa izin sahipsiz kalmaz; bu formu açan zaten ADMINS iznine sahiptir.
          const orphan = !!given?.grantedBy && !community.admins.some((a) => a.id === given.grantedBy);
          // Verilmişse yalnızca veren geri alır; verilmemişse yalnızca o izne sahip olan verir.
          const locked = given ? given.grantedBy !== community.me && !orphan : !can(p.key);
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
  admin,
  nameOf,
  onClose,
  onSave,
}: {
  admin: Admin;
  nameOf: (id: string | null) => string;
  onClose: () => void;
  onSave: (a: Admin, p: Permission[]) => void;
}) {
  const before = admin.grants.map((g) => g.permission);
  const [wanted, setWanted] = useState(before);
  const same = wanted.length === before.length && wanted.every((p) => before.includes(p));
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(admin, wanted);
      }}
    >
      <h2 className="text-lg font-semibold tracking-normal">{admin.fullName}</h2>
      <PermissionList admin={admin} wanted={wanted} setWanted={setWanted} nameOf={nameOf} />
      {!wanted.length && <p>Hiç izni kalmayan kişi yöneticilikten çıkar, üye olarak kalır.</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={same} className={btn("main")}>
          Kaydet
        </button>
        <button type="button" onClick={onClose} className={btn()}>
          Vazgeç
        </button>
      </div>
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
  onSave: (a: Admin, p: Permission[]) => void;
}) {
  const before = admin.grants.map((g) => g.permission);
  const [wanted, setWanted] = useState(before);
  const [leaving, setLeaving] = useState(false);
  // Onaydan vazgeçince odak "Yöneticilikten çık" düğmesine döner
  const leaveButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!leaving && refocus.current) leaveButton.current?.focus();
    refocus.current = false;
  }, [leaving]);
  const same = wanted.length === before.length && wanted.every((p) => before.includes(p));
  const text = block && LAST_ADMIN_TEXT[block];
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
            else onSave(admin, wanted);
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
          <div className="flex gap-3">
            <button type="submit" disabled={same} className={btn("main")}>
              Kaydet
            </button>
            <button type="button" onClick={onClose} className={btn()}>
              Vazgeç
            </button>
          </div>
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
            onNo={() => {
              refocus.current = true;
              setLeaving(false);
            }}
            onYes={() => onSave(admin, [])}
          />
        ) : (
          <button ref={leaveButton} type="button" onClick={() => setLeaving(true)} className={btn("quiet")}>
            Yöneticilikten çık
          </button>
        )}
      </div>
    </div>
  );
}

function NewAdmin({ onClose, onSave }: { onClose: () => void; onSave: (a: Admin, p: Permission[]) => void }) {
  const { community } = useCommunity();
  const [id, setId] = useState("");
  const [wanted, setWanted] = useState<Permission[]>([]);
  const [tried, setTried] = useState(false);
  const members = community.members
    .filter((m) => m.role === "MEMBER")
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setTried(true);
        const m = members.find((x) => x.id === id);
        if (!m) focusFirst(e.currentTarget, ["member"]);
        else if (wanted.length) onSave({ id: m.id, fullName: m.fullName, grants: [] }, wanted);
      }}
    >
      <SelectField
        name="member"
        label="Üye"
        hint="Yalnızca topluluğun üyeleri yönetici olabilir."
        error={tried && !id ? "Bir üye seç." : undefined}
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
          </option>
        ))}
      </SelectField>
      <PermissionList wanted={wanted} setWanted={setWanted} />
      {tried && !wanted.length && (
        <p role="alert" className="text-sm font-medium text-no">
          En az bir izin seç.
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" className={btn("main")}>
          Yönetici yap
        </button>
        <button type="button" onClick={onClose} className={btn()}>
          Vazgeç
        </button>
      </div>
    </form>
  );
}
