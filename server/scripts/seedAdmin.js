import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

dotenv.config();

const run = async () => {
  await connectDB();
  const email = process.env.ADMIN_EMAIL || 'admin@mtechsolar.com';
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const exists = await User.findOne({ $or: [{ email }, { username }] });
  if (exists) {
    console.log('Admin already exists');
  } else {
    await User.create({ name: 'Admin', email, username, password, role: 'ADMIN' });
    console.log(`Admin created: ${username} / ${password}`);
  }
  await mongoose.disconnect();
};

run().catch((e) => { console.error(e); process.exit(1); });
