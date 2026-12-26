// Match the cms-images bucket. Storage enforces its own type, size and RLS rules.
const extensions = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);
export const photoTypes = Array.from(extensions.keys()).join(",");

export function photoExtension(file: Pick<File, "type" | "size">): string {
  const extension = extensions.get(file.type);
  if (!extension) throw new Error("Choose a JPEG, PNG, WebP or GIF photo.");
  if (file.size <= 0 || file.size > 10 * 1024 * 1024)
    throw new Error("Choose a nonempty photo of 10 MB or less.");
  return extension;
}
