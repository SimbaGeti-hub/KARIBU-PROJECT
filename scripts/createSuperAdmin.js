const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

const createSuperAdmin = async () => {
    try {
        console.log('🔄 Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        // Check if super admin already exists
        const existingSuperAdmin = await User.findOne({ isSuperAdmin: true });
        
        if (existingSuperAdmin) {
            console.log('⚠️  Super Admin already exists!');
            console.log('📧 Email:', existingSuperAdmin.email);
            console.log('👤 Name:', `${existingSuperAdmin.firstName} ${existingSuperAdmin.lastName}`);
            console.log('\nℹ️  To reset password, delete this user and run script again.');
            process.exit(0);
        }

        // Create super admin
        const superAdmin = await User.create({
            firstName: 'Simba',
            lastName: 'Geti',
            email: 'janetjorom02@gmail.com',
            password: 'Janet@password123', // Change this to your desired password
            phone: '+256700000000',
            role: 'director',
            isSuperAdmin: true,
            isActive: true,
            activatedAt: new Date()
        });

        console.log('\n✅ Super Admin Created Successfully!');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📧 Email:', superAdmin.email);
        console.log('🔑 Password: Janet@password123');
        console.log('👤 Role: Director (Super Admin)');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('\n⚠️  IMPORTANT: Change this password after first login!');
        console.log('🔗 Login at: http://localhost:5000/html/login.html\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating super admin:', error.message);
        process.exit(1);
    }
};

createSuperAdmin();