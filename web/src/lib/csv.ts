/*
  CSV dosyası: Excel'in Türkçe sürümü noktalı virgül ve BOM bekler, yoksa sütunlar ve ş, ğ, ı bozulur.
  Hücre =, +, -, @ ile başlıyorsa başına ' konur: başvuru cevabı gibi kullanıcı metni Excel'de formül olarak çalışmasın.
*/
export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const text = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
