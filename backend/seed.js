import { randomBytes } from "node:crypto";
import { db, one } from "./db.js";
import { register } from "./auth.js";
import { create, change, accessible } from "./projects.js";
const password =
  process.env.DEMO_PASSWORD || randomBytes(12).toString("base64url");
let seeded = false;
try {
  await db.transaction(async (tx) => {
    if (await one(tx, "SELECT id FROM users LIMIT 1"))
      return console.log("Seed skipped. Database already has accounts.");
    const accounts = [];
    seeded = true;
    for (const [name, alias, role] of [
      ["Mira Patel", "student", "student"],
      ["Dr. Arun Rao", "faculty", "faculty"],
      ["Nadia Shah", "admin", "admin"],
      ["Dev Singh", "dev", "student"],
      ["Aisha Roy", "aisha", "student"],
    ]) {
      const { id } = await register(
        tx,
        { name, email: alias + "@hub.test", password, department: 1 },
        role,
      );
      accounts.push({ id, role });
    }
    const [student, faculty, admin] = accounts;
    for (const [title, category, description, days, status] of [
      [
        "Accessible campus maps",
        "Mobile",
        "Map step-free routes between teaching blocks and flag inaccessible entrances.",
        12,
        "Approved",
      ],
      [
        "Library occupancy forecast",
        "Data science",
        "Forecast study space demand from anonymised entry counts.",
        -2,
        "Draft",
      ],
      [
        "Water quality monitor",
        "IoT",
        "Collect pH and turbidity readings from a low-cost sensor network.",
        5,
        "Pending",
      ],
      [
        "Lecture archive search",
        "Web",
        "Index lecture transcripts and link results to playback timestamps.",
        8,
        "Draft",
      ],
      [
        "Solar microgrid simulator",
        "Energy",
        "Model storage needs across different household loads.",
        6,
        "Pending",
      ],
      [
        "Campus shuttle tracker",
        "Mobile",
        "Estimate arrival times from route and stop data for students commuting between campuses.",
        2,
        "Revision",
      ],
    ]) {
      const deadline = new Date(Date.now() + days * 86400000)
        .toISOString()
        .slice(0, 10);
      const { id } = await create(tx, student, {
        title,
        category,
        description,
        deadline,
      });
      const act = async (u, a, b, f) =>
        change(tx, u, await accessible(tx, u, id), a, b, f);
      await act(admin, "assign", { guide: faculty.id, deadline });
      await act(student, "member", { email: "dev@hub.test" });
      await act(student, "task", {
        person: student.id,
        title: "Document the test procedure",
      });
      if (status !== "Draft") {
        const buffer = Buffer.from(
          title +
            "\n" +
            description +
            "\n\nPilot protocol\nCompare a small sample with manually recorded observations. Track missing values separately.",
        );
        await act(
          student,
          "version",
          { versionNotes: "Pilot scope and validation plan" },
          { originalname: "proposal.txt", buffer, size: buffer.length },
        );
      }
      if (["Revision", "Approved"].includes(status)) {
        await act(faculty, "review", {
          number: 1,
          decision: status,
          feedback:
            status === "Revision"
              ? "Add a comparison with the published timetable. Include results from at least two peak-hour routes."
              : "Clear scope and a practical plan for validating accessible routes.",
          scores: [13, status === "Revision" ? 19 : 32, 17, 12, 14].map(
            (points) => ({ points }),
          ),
        });
      }
    }
  });
} finally {
  await db.close();
}
if (seeded && !process.env.DEMO_PASSWORD)
  console.log(
    "Generated password for newly seeded demo accounts only:",
    password,
  );
