import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { one } from "./db.js";
import { check, str, int } from "./validation.js";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const email = (b) => str(b.email, 254).toLowerCase();
export async function register(tx, b, role = "student") {
  check(["faculty", "student", "admin"].includes(role));
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email(b)), "Enter a valid email");
  check(
    typeof b.password === "string" &&
      b.password.trim().length >= 10 &&
      Buffer.byteLength(b.password) <= 72,
    "Password must contain at least 10 characters and at most 72 bytes",
  );
  return one(
    tx,
    "INSERT INTO users(name,email,password,role,department,enrollment) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
    str(b.name, 90),
    email(b),
    await bcrypt.hash(b.password, 11),
    role,
    int(b.department),
    b.enrollment ? str(b.enrollment, 50) : null,
  );
}
export async function login(tx, b) {
  const u = await one(
    tx,
    "SELECT id,password FROM users WHERE email=$1 AND active",
    email(b),
  );
  check(
    u &&
      typeof b.password === "string" &&
      Buffer.byteLength(b.password) <= 72 &&
      (await bcrypt.compare(b.password, u.password)),
    "Incorrect email or password",
    401,
  );
  return u;
}
export async function session(tx, id) {
  const token = randomBytes(32).toString("hex");
  await one(tx, "DELETE FROM sessions WHERE expires<=now()");
  await one(
    tx,
    "INSERT INTO sessions VALUES($1,$2,now()+interval '8 hours')",
    hash(token),
    id,
  );
  return token;
}
export const token = (req) =>
  hash(req.headers.cookie?.match(/(?:^|; )ph=([a-f0-9]{64})/)?.[1] || "");
export async function current(tx, req) {
  return one(
    tx,
    "SELECT id,name,email,role,department FROM sessions JOIN users ON person=id WHERE token=$1 AND active AND expires>now()",
    token(req),
  );
}
