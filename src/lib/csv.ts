/** Quote every field and keep customer-entered text from becoming spreadsheet formulas. */
export function csvRow(fields: readonly (string | number | null | undefined)[]): string {
  return fields
    .map((value) => {
      const cell = String(value ?? "");
      const plainText =
        typeof value === "string" && /^(?:[\t\r\n]|[\s\p{Cc}]*[=+@\-＝＋＠－])/u.test(cell)
          ? "'" + cell
          : cell;
      return '"' + plainText.replaceAll('"', '""') + '"';
    })
    .join(",");
}
