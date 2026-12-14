import 'dotenv/config';
import mongoose from 'mongoose';
import FreeGameSection from '../src/models/FreeGameSection.js';
import { loadEnv } from '../src/config/env.js';

const currentDate = '2026-12-12';
const section = (title, rows, { date = currentDate, notice = '' } = {}) => ({
  date,
  title,
  notice,
  label: 'OPEN TO CLOSE',
  rows,
});

const initialSections = [
  // section('MILAN MORNING', [['0', '5'], ['03', '08', '53', '58'], ['488', '456']]),
  // section('KALYAN MORNING', [['3', '8'], ['30', '35', '80', '85'], ['166', '134']]),
  // section('MADHUR MORNING', [['1', '6'], ['10', '15', '60', '65'], ['227', '367']]),
  section('SRIDEVI', [['2', '7'], ['23', '28', '73', '78'], ['679', '269']]),
  // section('MADHURI', [['2', '7'], ['20', '25', '70', '75'], ['679', '278']]),
  section('TIME BAZAR', [['2', '7'], ['21', '26', '71', '76'], ['246', '179']]),
  section('MADHUR DAY', [['0', '5'], ['00', '05', '50', '55'], ['127', '230']]),
  section('MILAN DAY', [['x', 'x', 'x', 'x']], { notice: 'Free game 1 baje aayega' }),
  section('RAJDHANI DAY', [['x', 'x', 'x', 'x']], { notice: 'Free game 1 baje aayega' }),
  section('SUPREME DAY', [['x', 'x', 'x', 'x']], { notice: 'Free game 3 baje aayega' }),
  section('KALYAN', [['x', 'x', 'x', 'x']], { notice: 'Free game 3 baje aayega' }),
  // section('MADHURI NIGHT', [['x', 'x', 'x', 'x']], { notice: 'Free game 6 baje aayega' }),
  section('SRIDEVI NIGHT', [['x', 'x', 'x', 'x']], { notice: 'Free game 7 baje aayega' }),
  section('SUPREME NIGHT', [['x', 'x', 'x', 'x']], { notice: 'Free game 8 baje aayega' }),
  section('MILAN NIGHT', [['x', 'x', 'x', 'x']], { notice: 'Free game 8 baje aayega' }),
  section('RAJDHANI NIGHT', [['x', 'x', 'x', 'x']], { date: '2026-12-14', notice: 'Free game 8 baje aayega' }),
  section('KALYAN NIGHT', [['x', 'x', 'x', 'x']], { date: '2026-12-14', notice: 'Free game 8 baje aayega' }),
  section('MAIN BAZAR', [['x', 'x', 'x', 'x']], { date: '2026-12-14', notice: 'Free game 8 baje aayega' }),
  section('MADHUR NIGHT', [['x', 'x', 'x', 'x']], { notice: 'Free game 8 baje aayega' }),
].map((item, displayOrder) => ({ ...item, displayOrder }));

try {
  const { MONGODB_URI } = loadEnv();
  await mongoose.connect(MONGODB_URI);
  const existingCount = await FreeGameSection.countDocuments();
  if (existingCount > 0) {
    console.log(`Skipped: ${existingCount} game sections already exist.`);
  } else {
    await FreeGameSection.insertMany(initialSections);
    console.log(`Seeded ${initialSections.length} Free Open Close game sections.`);
  }
} catch (error) {
  console.error('Unable to seed Free Open Close game sections:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}