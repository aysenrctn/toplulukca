"use client";

import { useEffect, useRef, useState } from "react";
import type { Application, ApplicationStatus } from "@/lib/admin-types";
import { shortDate } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { TODAY } from "@/mocks/today";
import { cx } from "../ui";
import { newId, useCommunity } from "./store";
import { downloadMembers } from "./documents";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  PageHead,
  Panel,
  Search,
  Split,
  Table,
  btn,
  matches,
  td,
  useNotice,
} from "./ui";

/* Başvurular (US-05): bekleyende en eski önce. Karar verilen başvuru bir daha işlenmez. */
export function Applications() {
  const { community, update } = useCommunity();
  const [status, setStatus] = useState<ApplicationStatus>("PENDING");
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const detail = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const of = (s: ApplicationStatus) =>
    community.applications
      .filter((a) => a.status === s)
      .sort((a, b) =>
        s === "PENDING" ? a.appliedAt.localeCompare(b.appliedAt) : (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""),
      );
  const list = of(status);
  // Geniş ekranda hep biri açıktır; dar ekranda açılan, listenin yerine gelir.
  const open = list.find((a) => a.id === openId) ?? list[0];

  useEffect(() => {
    if (openId) detail.current?.focus();
  }, [openId]);

  // Basılan düğme ekrandan kalkar; klavye ve ekran okuyucu sayfanın başına düşmesin.
  const backToList = () => {
    setOpenId(null);
    top.current?.focus({ preventScroll: true });
  };

  const decide = (a: Application, decision: "APPROVED" | "REJECTED") => {
    update((c) => ({
      applications: c.applications.map((x) => (x.id === a.id ? { ...x, status: decision, decidedAt: TODAY } : x)),
      members:
        decision === "APPROVED"
          ? [...c.members, { id: newId(), fullName: a.fullName, role: "MEMBER", joinedAt: TODAY }]
          : c.members,
    }));
    backToList();
    setNotice(decision === "APPROVED" ? `${a.fullName} üye oldu.` : `${a.fullName} için başvuru reddedildi.`);
  };

  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PageHead title="Başvurular" />
      {notice}
      <Filter
        label="Başvuru durumu"
        value={status}
        onChange={(s) => {
          setStatus(s);
          setOpenId(null);
        }}
        options={[
          { value: "PENDING", label: "Bekleyen", count: of("PENDING").length },
          { value: "APPROVED", label: "Kabul edilen", count: of("APPROVED").length },
          { value: "REJECTED", label: "Reddedilen", count: of("REJECTED").length },
        ]}
      />
      {!open ? (
        <p className="mt-6 rounded-2xl bg-surface px-6 py-10 text-ink-2">
          {status === "PENDING"
            ? "Bekleyen başvuru yok. Yeni başvuru gelince burada görünür."
            : "Bu listede başvuru yok."}
        </p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl bg-surface lg:grid lg:min-h-112 lg:grid-cols-[18rem_1fr]">
          <ul className={cx("divide-y divide-line-2 lg:border-r lg:border-line-2", openId && "max-lg:hidden")}>
            {list.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-current={a.id === open.id ? "true" : undefined}
                  onClick={() => setOpenId(a.id)}
                  className={cx(
                    "flex w-full items-center gap-3 px-5 py-3 text-start transition-colors hover:bg-soft",
                    a.id === open.id && "lg:bg-line-2 lg:font-semibold",
                  )}
                >
                  <Avatar name={a.fullName} />
                  <span className="min-w-0 flex-1 truncate">{a.fullName}</span>
                  <span className="shrink-0 text-sm font-normal text-muted">
                    {shortDate(a.decidedAt ?? a.appliedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div ref={detail} tabIndex={-1} className={cx("p-5 outline-none sm:p-7", !openId && "max-lg:hidden")}>
            <button type="button" onClick={backToList} className={cx(btn("quiet"), "mb-2 lg:hidden")}>
              Listeye dön
            </button>
            <ApplicationDetail key={open.id} app={open} onDecide={(d) => decide(open, d)} />
          </div>
        </div>
      )}
    </div>
  );
}

function ApplicationDetail({ app, onDecide }: { app: Application; onDecide: (d: "APPROVED" | "REJECTED") => void }) {
  const [rejecting, setRejecting] = useState(false);
  return (
    <>
      <h2 className="text-xl font-semibold tracking-normal">{app.fullName}</h2>
      <p className="mt-0.5 text-sm text-muted">
        {formatDate(app.appliedAt).long} başvurdu
        {app.decidedAt &&
          `, ${shortDate(app.decidedAt)} günü ${app.status === "APPROVED" ? "kabul edildi" : "reddedildi"}`}
      </p>
      <dl className="mt-6 max-w-prose space-y-5">
        {app.answers.map((x) => (
          <div key={x.questionId}>
            <dt className="text-sm text-ink-2">{x.question}</dt>
            <dd className="mt-1 text-base wrap-anywhere">{x.answer}</dd>
          </div>
        ))}
      </dl>
      {!app.answers.length && <p className="text-ink-2">Başvuru sırasında topluluğun sorusu yoktu.</p>}
      {app.status === "PENDING" && (
        <div className="mt-8">
          {rejecting ? (
            <Confirm
              question={`${app.fullName} için başvuru reddedilsin mi?`}
              detail="Bildirim alır. Karar değiştirilemez, ama isterse yeniden başvurabilir."
              yes="Reddet"
              onYes={() => onDecide("REJECTED")}
              onNo={() => setRejecting(false)}
            />
          ) : (
            <div className="flex gap-3">
              <button type="button" onClick={() => onDecide("APPROVED")} className={btn("main")}>
                Kabul et
              </button>
              <button type="button" onClick={() => setRejecting(true)} className={btn()}>
                Reddet
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/* Üye listesi: ada göre. E-posta ve telefon gösterilmez (plan 7.5). */
export function Members() {
  const { community } = useCommunity();
  const [q, setQ] = useState("");
  const [count, setCount] = useState(25);
  const all = community.members;
  const list = all.filter((m) => matches(m.fullName, q)).sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
  const newest = [...all].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)).slice(0, 4);
  const month = TODAY.slice(0, 7);

  return (
    <>
      <PageHead title="Üyeler">
        <Search
          label="Üye ara"
          value={q}
          onChange={(v) => {
            setQ(v);
            setCount(25);
          }}
        />
      </PageHead>
      <Split
        side={
          <>
            <Panel title="Toplam">
              <Facts
                items={[
                  ["Üye", all.length],
                  ["Yönetici", all.filter((m) => m.role === "ADMIN").length],
                  ["Bu ay katılan", all.filter((m) => m.joinedAt.startsWith(month)).length],
                ]}
              />
              <button type="button" onClick={() => downloadMembers(community)} className={cx(btn(), "mt-5 w-full")}>
                Listeyi indir
              </button>
            </Panel>
            <Panel title="Son katılanlar">
              <ul className="divide-y divide-line-2">
                {newest.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <Avatar name={m.fullName} />
                    <span className="min-w-0 flex-1 truncate font-medium">{m.fullName}</span>
                    <span className="text-sm text-muted">{shortDate(m.joinedAt)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        }
      >
        {list.length ? (
          <>
            <Table label="Üye listesi" head={["Ad", "Rol", "Katılma tarihi"]}>
              {list.slice(0, count).map((m) => (
                <tr key={m.id}>
                  <td className={cx(td, "py-2.5 font-medium")}>
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <Avatar name={m.fullName} />
                      {m.fullName}
                    </span>
                  </td>
                  <td className={td}>{m.role === "ADMIN" ? "Yönetici" : "Üye"}</td>
                  <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                    {shortDate(m.joinedAt)} {m.joinedAt.slice(0, 4)}
                  </td>
                </tr>
              ))}
            </Table>
            {list.length > count && (
              <button type="button" onClick={() => setCount((c) => c + 25)} className={cx(btn(), "mt-5")}>
                Sonraki {Math.min(25, list.length - count)} üye
              </button>
            )}
          </>
        ) : (
          <Empty>“{q}” adında üye yok.</Empty>
        )}
      </Split>
    </>
  );
}
