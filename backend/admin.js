import { one } from "./db.js";
import { allow } from "./projects.js";
import { check, str, int } from "./validation.js";
import { register } from "./auth.js";
export async function administer(tx, u, action, b) {
  allow(u, "admin");
  switch (action) {
    case "department":
      return one(
        tx,
        "INSERT INTO departments(name) VALUES($1)",
        str(b.name, 80),
      );
    case "rename":
      return one(
        tx,
        "UPDATE departments SET name=$2 WHERE id=$1",
        int(b.id),
        str(b.name, 80),
      );
    case "user":
      check(["student", "faculty"].includes(b.role));
      return register(tx, b, b.role);
    case "access":
      check(
        await one(
          tx,
          "UPDATE users SET active=NOT active WHERE id=$1 AND role!='admin' RETURNING id",
          int(b.id),
        ),
        "Invalid account",
      );
      return one(tx, "DELETE FROM sessions WHERE person=$1", b.id);
    case "settings": {
      check(
        Array.isArray(b.rubric) && b.rubric.length > 0 && b.rubric.length <= 12,
        "Use 1–12 criteria",
      );
      const rubric = b.rubric.map((r) => ({
        name: str(r?.name, 80),
        max: int(r?.max, 100),
      }));
      check(
        new Set(rubric.map((r) => r.name.toLowerCase())).size === rubric.length,
        "Duplicate criterion",
      );
      return one(
        tx,
        "UPDATE settings SET days=$1,rubric=$2",
        int(b.days, 60),
        JSON.stringify(rubric),
      );
    }
    default:
      check(false, "Unknown action", 404);
  }
}
