import { describe, expect, it } from "vitest";
import { toNotification, type NotificationResponse } from "./notifications";

const base: NotificationResponse = {
  id: "n1",
  type: "MEMBERSHIP_APPROVED",
  createdAt: "2026-12-09T22:30:00Z",
  readAt: null,
  communityName: "Robotik Topluluğu",
  communitySlug: "robotik",
  eventTitle: null,
  eventSlug: null,
};

describe("toNotification", () => {
  it("topluluk bildirimi topluluk sayfasına gider; gün Türkiye saatine göredir", () => {
    expect(toNotification(base)).toEqual({
      id: "n1",
      text: "Robotik Topluluğu: başvurun kabul edildi, artık üyesin.",
      club: { initials: "RO" },
      href: "/k/robotik",
      date: "2026-12-10",
      read: false,
    });
    expect(toNotification({ ...base, type: "MEMBERSHIP_REJECTED" }).text).toContain("kabul edilmedi");
    expect(toNotification({ ...base, readAt: "2026-12-11T08:00:00Z" }).read).toBe(true);
  });

  it("etkinlik bildirimi etkinliğin adını söyler ve sayfasına gider", () => {
    const event = { eventTitle: "Açık Atölye", eventSlug: "acik-atolye" };
    expect(toNotification({ ...base, ...event, type: "EVENT_CANCELLED" })).toMatchObject({
      text: "“Açık Atölye” iptal edildi.",
      href: "/e/acik-atolye",
    });
    expect(toNotification({ ...base, ...event, type: "EVENT_UPDATED" }).text).toContain("“Açık Atölye”");
  });

  it("izin bildirimi kimin izni olduğunu söylemez, bilinmeyen tür zili bozmaz", () => {
    expect(toNotification({ ...base, type: "ADMIN_PERMISSIONS_CHANGED" }).text).toBe(
      "Robotik Topluluğu: yönetici izinlerinde değişiklik oldu.",
    );
    expect(toNotification({ ...base, type: "YENI_TUR" as NotificationResponse["type"] }).text).toContain("Robotik Topluluğu");
  });
});
