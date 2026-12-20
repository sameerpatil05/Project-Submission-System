import { db } from "./db.js";
await db.close();
console.log("Schema ready");
