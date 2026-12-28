import { expect, it } from "vitest";
import { institution } from "@/config/institution";
import { reportUrl } from "./report";

it("içeriğin adını ve sayfanın adresini taslağa yazar", () => {
  const title = "Kod & kahve? %50 #1";
  const url = new URL(reportUrl({ kind: "Etkinlik", title, path: "/e/kod-kahve" }, "https://ornek.test"));
  expect(url.protocol).toBe("mailto:");
  expect(url.pathname).toBe(institution.contactEmail);
  // Addaki işaretler taslağı bölmez, yeni alan (ör. alıcı) ekleyemez
  expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
  expect(url.searchParams.get("subject")).toBe(`Bildirim: ${title}`);
  expect(url.searchParams.get("body")).toContain(`Etkinlik: ${title}\r\nhttps://ornek.test/e/kod-kahve\r\n`);
});
