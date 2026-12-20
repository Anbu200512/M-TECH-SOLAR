import dotenv from 'dotenv';
import app from './app.js';
import connectDB from './config/db.js';
import { getSettings } from './services/settingsService.js';
import User from './models/User.js';
import Category from './models/Category.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

const bootstrap = async () => {
  await connectDB();
  await getSettings();

  // seed default admin if no users exist
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    await User.create({
      name: 'Admin',
      email: 'admin@mtechsolar.com',
      username: 'admin',
      password: 'admin123',
      role: 'ADMIN'
    });
    console.log('Default admin created: admin / admin123');
  }

  const catCount = await Category.countDocuments();
  if (catCount === 0) {
    await Category.insertMany([
      'Solar Panels','Solar Inverters','Solar Batteries','Solar Cables','Solar Accessories','Mounting Structures','Other Products'
    ].map(name => ({ name })));
    console.log('Default categories seeded');
  }

  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
