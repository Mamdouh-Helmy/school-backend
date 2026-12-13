
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { User } from "../src/models";
import { hashPassword } from "../src/lib/auth";

// Load .env and .env.local files
loadEnvConfig(process.cwd());

async function main() {
  const username = (
    process.env.SEED_ADMIN_USERNAME || "admin"
  ).toLowerCase();

  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!password || password.length < 10) {
    throw new Error(
      "Set SEED_ADMIN_PASSWORD (10+ chars) in .env.local"
    );
  }

  await connectDB();

  try {
    const existingUser = await User.exists({ username });

    if (existingUser) {
      console.log(`User "${username}" already exists, nothing to do.`);
      return;
    }

    const passwordHash = await hashPassword(password);

    await User.create({
      username,
      name: "School Admin",
      role: "admin",
      passwordHash,
    });

    console.log(
      `Admin "${username}" created successfully. Change the password after first login.`
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Failed to create admin:", error);
  process.exit(1);
});
