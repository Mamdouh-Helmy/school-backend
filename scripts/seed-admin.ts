import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { User } from "../src/models";
import { hashPassword } from "../src/lib/auth";

async function main() {
  const username = (process.env.SEED_ADMIN_USERNAME || "admin").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 10) throw new Error("Set SEED_ADMIN_PASSWORD (10+ chars) in .env");
  await connectDB();
  if (await User.exists({ username })) {
    console.log(`User "${username}" already exists, nothing to do.`);
  } else {
    await User.create({ username, name: "School Admin", role: "admin", passwordHash: await hashPassword(password) });
    console.log(`Admin "${username}" created. Change the password after first login.`);
  }
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
