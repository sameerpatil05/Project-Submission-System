export function check(ok, message = "Invalid input", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { publicStatus: status });
}
export function str(value, max = 1500) {
  check(
    typeof value === "string" &&
      value.trim() &&
      value.length <= max &&
      !value.includes("\0"),
    "Required text missing or too long (limit " + max + ")",
  );
  return value.trim();
}
export function int(n, max = 2147483647, min = 1) {
  check(
    (typeof n === "string" || typeof n === "number") &&
      /^\d+$/.test(n) &&
      Number(n) >= min &&
      Number(n) <= max,
    "Enter a whole number from " + min + " to " + max,
  );
  return Number(n);
}
export function date(s) {
  check(
    typeof s === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s),
    "Invalid date",
  );
  return s;
}
export function file(f) {
  check(
    f?.size && f.size <= 10 * 1024 * 1024,
    "Choose a nonempty file up to 10 MiB",
  );
  const name = str(f.originalname, 160);
  check(!/[\\/\x00-\x1f]/.test(name), "Invalid file name");
  const ext = name.split(".").pop().toLowerCase();
  const signatures = {
    pdf: "255044462d",
    zip: "504b0304",
    docx: "504b0304",
    pptx: "504b0304",
    png: "89504e470d0a1a0a",
    jpg: "ffd8ff",
    jpeg: "ffd8ff",
  };
  const magic = Object.hasOwn(signatures, ext) && signatures[ext];
  check(
    name.includes(".") &&
      (ext === "txt"
        ? !f.buffer.includes(0) && !f.buffer.toString().includes("�")
        : magic && f.buffer.subarray(0, 8).toString("hex").startsWith(magic)),
    "Unsupported file or content does not match extension",
  );
  return name;
}
