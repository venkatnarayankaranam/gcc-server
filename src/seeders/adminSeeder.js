const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/gcc-hiring');
    console.log('Connected to MongoDB');

    const existingAdmin = await User.findOne({ email: 'admin@gcc.com' });
    if (existingAdmin) {
      console.log('Admin user already exists');
      process.exit(0);
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('admin@GCC', salt);

    const admin = new User({
      name: 'Admin',
      rollNo: 'ADMIN001',
      email: 'admin@gcc.com',
      passwordHash,
      college: 'GCC Administration',
      role: 'admin'
    });

    await admin.save();
    console.log('Admin user created successfully');
    console.log('Email: admin@gcc.com');
    console.log('Password: admin@GCC');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error);
    process.exit(1);
  }
};

seedAdmin();
