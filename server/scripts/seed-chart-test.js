import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

await mongoose.connect(process.env.MONGODB_URI);

const markets = mongoose.connection.db.collection('markets');
await markets.updateOne(
  { slug: 'kalyan' },
  {
    $set: { name: 'Kalyan', slug: 'kalyan', openTime: '04:20 PM', closeTime: '06:20 PM', isActive: true, displayOrder: 1, updatedAt: new Date() },
    $setOnInsert: { createdAt: new Date() }
  },
  { upsert: true }
);
const market = await markets.findOne({ slug: 'kalyan' });

const users = mongoose.connection.db.collection('users');
const existing = await users.findOne({ username: 'superadmin' });
if (!existing) {
  await users.insertOne({
    username: 'superadmin',
    email: 'superadmin@Kapil-Matka.local',
    mobile: '9000000000',
    passwordHash: await bcrypt.hash('SuperAdmin123', 12),
    role: 'superadmin',
    expertsForumPostingEnabled: true,
    status: 'active',
    pointsBalance: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  });
}

console.log(JSON.stringify({ marketId: String(market._id) }));
await mongoose.disconnect();
