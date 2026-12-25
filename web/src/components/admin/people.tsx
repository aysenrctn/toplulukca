"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Application, ApplicationStatus, Member } from "@/lib/admin-types";
import { shortDate } from "@/lib/admin";
import { isApiError } from "@/lib/api-errors";
import { dayOf, formatDate } from "@/lib/format";
import {
  applicationsPath,
  decideApplication,
  loadAllMembers,
  loadApplications,
  loadMembers,
  membersPath,
  type MemberCounts,
} from "@/lib/manage";
import { useList } from "@/lib/use-list";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";
import { cx } from "../ui";
import { ActionError, useAction } from "../use-action";
import { newId, useCommunity, useOverview, useSlug } from "./store";
import { downloadMembers } from "./documents";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  LoadFailed,
  MoreButton,
  PageHead,
  Panel,
  Search,
  Skeletons,
  Split,
  Table,
  btn,
  matches,
  td,
  useNotice,
} from "./ui";

type Decision = "APPROVED" | "REJECTED";

/* Başvurular (US-05): bekleyende en eski önce. Karar verilen başvuru bir daha işlenmez. */
export function LiveApplications() {
  const slug = useSlug();
  const overview = useOverview();
  const [status, setStatus] = useState<ApplicationStatus>("PENDING");
  const list = useList(applicationsPath(slug, status), 50, loadApplications);

  const decide = async (a: Application, decision: Decision) => {
    let late = false;
    try {
      await decideApplication(slug, a.id, decision);
    } catch (e) {
      // Sayfa açıkken başka yönetici karar vermiş ya da başvuran geri çekmiş.
      if (!isApiError(e, "APPLICATION_ALREADY_DECIDED") && !isApiError(e, "NOT_FOUND")) throw e;
      late = true;
    }
    // Ekrandakiler bittiyse sıradaki başvurular okunur; yoksa "bekleyen yok" yazardı.
    const last = list.data?.items.length === 1 && list.hasMore;
    if (late || last) await list.reload().catch(() => list.remove(a.id));
    else list.remove(a.id);
    // Menüdeki sayı; okunamazsa sonraki açılışta düzelir.
    void overview.reload().catch(() => {});
    return late ? `${a.fullName} için başvuru bu sırada sonuçlanmış ya da geri çekilmiş. Listeyi güncelledik.` : decided(a, decision);
  };

  const pending = overview.data?.applications?.pendingCount;
  return (
    <ApplicationsView
      status={status}
      onStatus={setStatus}
      // Yalnızca bilinen sayı yazılır: açık listenin toplamı ve özetten gelen bekleyen sayısı
      counts={{ PENDING: pending, [status]: list.data?.total ?? (status === "PENDING" ? pending : undefined) }}
      list={list.data?.items}
      failed={list.error ? <LoadFailed error={list.error} onRetry={list.retry} /> : undefined}
      onMore={list.hasMore ? list.more : undefined}
      onDecide={decide}
    />
  );
}

const decided = (a: Application, decision: Decision) =>
  decision === "APPROVED" ? `${a.fullName} üye oldu.` : `${a.fullName} için başvuru reddedildi.`;

/* Tasarım incelemesi: örnek veri, karar yalnızca bu sayfada değişir */
export function Applications() {
  const { community, update } = useCommunity();
  const [status, setStatus] = useState<ApplicationStatus>("PENDING");
  const of = (s: ApplicationStatus) =>
    community.applications
      .filter((a) => a.status === s)
      .sort((a, b) =>
        s === "PENDING" ? a.appliedAt.localeCompare(b.appliedAt) : (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""),
      );
  const decide = async (a: Application, decision: Decision) => {
    update((c) => ({
      applications: c.applications.map((x) => (x.id === a.id ? { ...x, status: decision, decidedAt: TODAY } : x)),
      members:
        decision === "APPROVED"
          ? [...c.members, { id: newId(), fullName: a.fullName, role: "MEMBER", joinedAt: TODAY }]
          : c.members,
    }));
    return decided(a, decision);
  };
  return (
    <ApplicationsView
      status={status}
      onStatus={setStatus}
      counts={{ PENDING: of("PENDING").length, APPROVED: of("APPROVED").length, REJECTED: of("REJECTED").length }}
      list={of(status)}
      onDecide={decide}
    />
  );
}

function ApplicationsView({
  status,
  onStatus,
  counts,
  list,
  failed,
  onMore,
  onDecide,
}: {
  status: ApplicationStatus;
  onStatus: (s: ApplicationStatus) => void;
  counts: Partial<Record<ApplicationStatus, number>>;
  /** Okunana kadar boş */
  list?: Application[];
  /** Okunamadıysa listenin yerine */
  failed?: ReactNode;
  onMore?: () => Promise<void>;
  /** Sonucu anlatan cümleyi döner; başarısızsa ApiError fırlatır */
  onDecide: (a: Application, decision: Decision) => Promise<string>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();
  const detail = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  // Geniş ekranda hep biri açıktır; dar ekranda açılan, listenin yerine gelir.
  const open = list?.find((a) => a.id === openId) ?? list?.[0];

  useEffect(() => {
    if (openId) detail.current?.focus();
  }, [openId]);

  // Basılan düğme ekrandan kalkar; klavye ve ekran okuyucu sayfanın başına düşmesin.
  const backToList = () => {
    setOpenId(null);
    top.current?.focus({ preventScroll: true });
  };

  const decide = async (a: Application, decision: Decision) => {
    const result = await onDecide(a, decision);
    backToList();
    setNotice(result);
  };

  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PageHead title="Başvurular" />
      {notice}
      <Filter
        label="Başvuru durumu"
        value={status}
        onChange={(s) => {
          onStatus(s);
          setOpenId(null);
          setNotice("");
        }}
        options={[
          { value: "PENDING", label: "Bekleyen", count: counts.PENDING },
          { value: "APPROVED", label: "Kabul edilen", count: counts.APPROVED },
          { value: "REJECTED", label: "Reddedilen", count: counts.REJECTED },
        ]}
      />
      {failed ? (
        <div className="mt-6">{failed}</div>
      ) : !list ? (
        <Skeletons label="Başvurular yükleniyor" />
      ) : !open ? (
        <p className="mt-6 rounded-2xl bg-surface px-6 py-10 text-ink-2">
          {status === "PENDING"
            ? "Bekleyen başvuru yok. Yeni başvuru gelince burada görünür."
            : "Bu listede başvuru yok."}
        </p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl bg-surface lg:grid lg:min-h-112 lg:grid-cols-[18rem_1fr]">
          <div className={cx("lg:border-r lg:border-line-2", openId && "max-lg:hidden")}>
            <ul className="divide-y divide-line-2">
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
            {onMore && (
              <div className="px-5 py-3">
                <MoreButton onMore={onMore}>Daha fazla göster</MoreButton>
              </div>
            )}
          </div>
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

function ApplicationDetail({ app, onDecide }: { app: Application; onDecide: (d: Decision) => Promise<void> }) {
  const [rejecting, setRejecting] = useState(false);
  const approve = useAction(() => onDecide("APPROVED"));
  const reject = useAction(() => onDecide("REJECTED"));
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
              busy={reject.busy}
              onYes={reject.start}
              onNo={() => {
                reject.clearError();
                setRejecting(false);
              }}
            />
          ) : (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={approve.start}
                aria-disabled={approve.busy}
                aria-busy={approve.busy}
                className={btn("main")}
              >
                {approve.busy ? "Gönderiliyor…" : "Kabul et"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (approve.busy) return;
                  approve.clearError();
                  setRejecting(true);
                }}
                className={btn()}
              >
                Reddet
              </button>
            </div>
          )}
          <ActionError error={approve.error ?? reject.error} />
        </div>
      )}
    </>
  );
}

const MEMBER_PAGE = 25;

/* Üye listesi: ada göre. E-posta ve telefon gösterilmez (plan 7.5). */
export function LiveMembers() {
  const slug = useSlug();
  const [q, setQ] = useState("");
  // Her harfte istek atılmasın diye yazma durunca aranır.
  const [asked, setAsked] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAsked(q), 300);
    return () => clearTimeout(timer);
  }, [q]);
  const list = useList(membersPath(slug, { q: asked, limit: MEMBER_PAGE }), MEMBER_PAGE, loadMembers);
  // Sayılar bütün topluluğundur; aramadan etkilenmez.
  const newest = useLoad(membersPath(slug, { sort: "newest", limit: 4 }), loadMembers);
  const total = list.data?.total ?? 0;
  const shown = list.data?.items.length ?? 0;
  return (
    <MembersView
      q={q}
      onSearch={setQ}
      list={list.data?.items}
      failed={list.error ? <LoadFailed error={list.error} onRetry={list.retry} /> : undefined}
      counts={newest.data?.counts}
      newest={newest.data?.items}
      left={Math.min(MEMBER_PAGE, total - shown)}
      onMore={list.more}
      onDownload={async () => downloadMembers(slug, await loadAllMembers(slug), dayOf(new Date()))}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function Members() {
  const { community } = useCommunity();
  const [q, setQ] = useState("");
  const [count, setCount] = useState(MEMBER_PAGE);
  const all = community.members;
  const list = all.filter((m) => matches(m.fullName, q)).sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
  return (
    <MembersView
      q={q}
      onSearch={(v) => {
        setQ(v);
        setCount(MEMBER_PAGE);
      }}
      list={list.slice(0, count)}
      counts={{
        members: all.length,
        admins: all.filter((m) => m.role === "ADMIN").length,
        joinedThisMonth: all.filter((m) => m.joinedAt.startsWith(TODAY.slice(0, 7))).length,
      }}
      newest={[...all].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)).slice(0, 4)}
      left={Math.min(MEMBER_PAGE, list.length - count)}
      onMore={async () => setCount((c) => c + MEMBER_PAGE)}
      onDownload={async () => downloadMembers(community.slug, all, TODAY)}
    />
  );
}

function MembersView({
  q,
  onSearch,
  list,
  failed,
  counts,
  newest,
  left,
  onMore,
  onDownload,
}: {
  q: string;
  onSearch: (q: string) => void;
  /** Okunana kadar boş */
  list?: Member[];
  failed?: ReactNode;
  counts?: MemberCounts;
  newest?: Member[];
  /** Sonraki sayfada gelecek üye sayısı */
  left: number;
  onMore: () => Promise<void>;
  onDownload: () => Promise<void>;
}) {
  const download = useAction(onDownload);
  return (
    <>
      <PageHead title="Üyeler">
        <Search
          label="Üye ara"
          value={q}
          onChange={onSearch}
        />
      </PageHead>
      <Split
        side={
          <>
            <Panel title="Toplam">
              <Facts
                items={[
                  ["Üye", counts?.members ?? "…"],
                  ["Yönetici", counts?.admins ?? "…"],
                  ["Bu ay katılan", counts?.joinedThisMonth ?? "…"],
                ]}
              />
              <button
                type="button"
                onClick={download.start}
                aria-disabled={download.busy}
                aria-busy={download.busy}
                className={cx(btn(), "mt-5 w-full")}
              >
                {download.busy ? "Hazırlanıyor…" : "Listeyi indir"}
              </button>
              <ActionError error={download.error} />
            </Panel>
            <Panel title="Son katılanlar">
              <ul className="divide-y divide-line-2">
                {newest?.map((m) => (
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
        {failed ?? (!list ? (
          <Skeletons label="Üyeler yükleniyor" />
        ) : list.length ? (
          <>
            <Table label="Üye listesi" head={["Ad", "Rol", "Katılma tarihi"]}>
              {list.map((m) => (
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
            {left > 0 && (
              <div className="mt-5">
                <MoreButton onMore={onMore}>Sonraki {left} üye</MoreButton>
              </div>
            )}
          </>
        ) : (
          <Empty>{q.trim() ? `“${q.trim()}” adında üye yok.` : "Henüz üye yok."}</Empty>
        ))}
      </Split>
    </>
  );
}
