"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { AdminAnnouncement } from "@/lib/admin-types";
import { shortDate } from "@/lib/admin";
import { TODAY } from "@/mocks/today";
import { cx } from "../ui";
import { newId, useCommunity } from "./store";
import {
  Empty,
  Facts,
  PageHead,
  Panel,
  RadioField,
  Split,
  Table,
  TextArea,
  TextField,
  btn,
  focusFirst,
  rowLink,
  td,
  useNotice,
} from "./ui";

export function AnnouncementList() {
  const { community, base } = useCommunity();
  const list = [...community.announcements].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return (
    <>
      <PageHead title="Duyurular">
        <Link href={`${base}/duyurular/yeni`} className={btn("main")}>
          Yeni duyuru
        </Link>
      </PageHead>
      {list.length ? (
        <Table label="Duyurular" head={["Duyuru", "Tarih", "Kim görür", "Durum"]}>
          {list.map((a) => (
            <tr key={a.id}>
              <td className={cx(td, "min-w-52")}>
                <Link href={`${base}/duyurular/${a.id}`} className={rowLink}>
                  {a.title}
                </Link>
                <span className="mt-0.5 line-clamp-1 text-sm text-muted">{a.content}</span>
              </td>
              <td className={cx(td, "whitespace-nowrap tabular-nums")}>{shortDate(a.publishedAt)}</td>
              <td className={cx(td, "whitespace-nowrap")}>{a.visibility === "PUBLIC" ? "Herkes" : "Üyeler"}</td>
              <td className={cx(td, "whitespace-nowrap")}>
                {a.status === "PUBLISHED" ? "Yayında" : "Yayından kaldırıldı"}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>Henüz duyuru yok.</Empty>
      )}
    </>
  );
}

export function AnnouncementEditor({ id }: { id: string }) {
  const { community, base } = useCommunity();
  const item = community.announcements.find((a) => a.id === id);
  if (!item && id !== "yeni")
    return <PageHead title="Bu duyuruyu bulamadık" back={{ href: `${base}/duyurular`, label: "Duyurulara dön" }} />;
  return <AnnouncementForm key={id} item={item} />;
}

function AnnouncementForm({ item }: { item?: AdminAnnouncement }) {
  const { base, update } = useCommunity();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(item?.title ?? "");
  const [content, setContent] = useState(item?.content ?? "");
  const [visibility, setVisibility] = useState(item?.visibility ?? "PUBLIC");
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [notice, setNotice] = useNotice();
  const live = item?.status === "PUBLISHED";

  const save = (status: AdminAnnouncement["status"], done: string) => {
    const next = {
      title: title.trim() ? undefined : "Duyurunun başlığını yaz.",
      content: content.trim() ? undefined : "Duyurunun metnini yaz.",
    };
    setErrors(next);
    if (next.title || next.content) return focusFirst(form.current, [next.title ? "title" : "content"]);
    if (item) {
      update((c) => ({
        announcements: c.announcements.map((a) =>
          a.id === item.id ? { ...a, title, content, visibility, status } : a,
        ),
      }));
      setNotice(done);
      window.scrollTo({ top: 0 });
    } else {
      update((c) => ({
        announcements: [...c.announcements, { id: newId(), title, content, visibility, status, publishedAt: TODAY }],
      }));
      router.push(`${base}/duyurular`);
    }
  };

  return (
    <>
      <PageHead
        title={item ? "Duyuruyu düzenle" : "Yeni duyuru"}
        back={{ href: `${base}/duyurular`, label: "Duyurulara dön" }}
      />
      {notice}
      {item && !live && <p className="mb-6 text-ink-2">Bu duyuru yayında değil, yalnızca yöneticiler görür.</p>}
      <Split
        side={
          <>
            <Panel title="Böyle görünecek">
              <p className="font-semibold wrap-anywhere">{title || "Duyurunun başlığı"}</p>
              <p className="mt-2 max-h-72 overflow-y-auto text-sm wrap-anywhere whitespace-pre-line text-ink-2">
                {content || "Duyurunun metni burada görünür."}
              </p>
            </Panel>
            <Panel title="Durum">
              <Facts
                items={[
                  ["Yayın", !item ? "Yeni" : live ? "Yayında" : "Kaldırıldı"],
                  ["Kim görür", visibility === "PUBLIC" ? "Herkes" : "Üyeler"],
                  ...(item ? [["Tarih", shortDate(item.publishedAt)] as [string, string]] : []),
                ]}
              />
            </Panel>
          </>
        }
      >
        <Panel>
          <form
            ref={form}
            noValidate
            data-endpoint=""
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              save("PUBLISHED", live ? "Değişiklikler kaydedildi." : "Duyuru yeniden yayımlandı.");
            }}
          >
            <TextField
              name="title"
              label="Başlık"
              maxLength={160}
              value={title}
              error={errors.title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((s) => ({ ...s, title: undefined }));
              }}
            />
            <TextArea
              name="content"
              label="Metin"
              rows={8}
              maxLength={4000}
              value={content}
              error={errors.content}
              onChange={(e) => {
                setContent(e.target.value);
                setErrors((s) => ({ ...s, content: undefined }));
              }}
            />
            <RadioField
              name="visibility"
              legend="Kim görür"
              value={visibility}
              onChange={setVisibility}
              options={[
                { value: "PUBLIC", label: "Herkes" },
                { value: "MEMBERS_ONLY", label: "Yalnızca üyeler" },
              ]}
            />
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
              <button type="submit" className={btn("main")}>
                {live ? "Kaydet" : item ? "Yeniden yayımla" : "Yayımla"}
              </button>
              {live && (
                <button
                  type="button"
                  onClick={() => save("UNPUBLISHED", "Duyuru yayından kaldırıldı.")}
                  className={cx(btn("quiet"), "ml-auto")}
                >
                  Yayından kaldır
                </button>
              )}
            </div>
          </form>
        </Panel>
      </Split>
    </>
  );
}
