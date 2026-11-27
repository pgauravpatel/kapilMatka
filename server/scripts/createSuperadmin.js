import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import { loadEnv } from '../src/config/env.js';

async function main() {
  const env = loadEnv();
  const username = String(process.env.SUPERADMIN_USERNAME || '').trim();
  const email = String(process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const mobile = String(process.env.SUPERADMIN_MOBILE || '').trim();
  const password = process.env.SUPERADMIN_PASSWORD;

  if (username.length < 3 || username.length > 30) throw new Error('SUPERADMIN_USERNAME must be 3 to 30 characters');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) throw new Error('SUPERADMIN_EMAIL must be valid');
  if (!/^\+?[0-9]{10,15}$/.test(mobile)) throw new Error('SUPERADMIN_MOBILE must be a valid phone number');
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) throw new Error('SUPERADMIN_PASSWORD must be 8 to 72 characters');

  await mongoose.connect(env.MONGODB_URI);
  try {
    if (await User.exists({ role: 'superadmin' })) {
      throw new Error('A Superadmin account already exists; refusing to create another');
    }
    const user = await User.create({
      username,
      email,
      mobile,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'superadmin',
      expertsForumPostingEnabled: true,
      status: 'active',
    });
    console.log(`Superadmin account created: ${user.username}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error('Unable to create Superadmin:', error.message);
  process.exitCode = 1;
});
