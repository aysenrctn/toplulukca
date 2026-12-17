"use client";

import { useState } from "react";
import { PERMISSIONS } from "@/lib/admin";
import type { Admin, Permission } from "@/lib/admin-types";
import { cx } from "../ui";
import { useCommunity } from "./store";
import { Avatar, PageHead, Panel, SelectField, Table, btn, focusFirst, td, useNotice } from "./ui";

/*
  Yöneticiler (plan 3.4): her yönetici görür, değiştirmek ADMINS izni ister. Kurallar:
  kimse kendisinde olmayan izni veremez; izni veren geri alır, veren artık yönetici değilse ADMINS izni olan (karar #21); bütün izinleri alınan üyeliğe döner.
*/
export function Admins() {
  const { community, can, update } = useCommunity();
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const manage = can("ADMINS");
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
    update((c) => ({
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
          <Table
            label="Yöneticiler ve izinleri"
            head={["Ad", ...PERMISSIONS.map((p) => p.label), ...(manage ? [""] : [])]}
          >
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
                {manage && (
                  <td className={td}>
                    {a.id !== community.me && (
                      <button type="button" onClick={() => edit(a.id)} className={cx(btn("quiet"), "-my-2.5")}>
                        Değiştir<span className="sr-only">: {a.fullName}</span>
                      </button>
                    )}
                  </td>
                )}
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
