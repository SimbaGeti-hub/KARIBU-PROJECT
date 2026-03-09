const express = require('express');
const dotenv = require('dotenv');
const morgan = require('morgan');
const colors = require('colors');
const cors = require('cors');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

// Load env vars
// dotenv.config({ path: './config/config.env' });
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Body parser
app.use(express.json());

// Enable CORS
app.use(cors());

// Dev logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Serve static files
app.use('/public', express.static('public'));
app.use('/html', express.static('html'));

// Serve index.html at root
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/html/index.html');
});

// Route files
const auth = require('./routes/auth');
const branches = require('./routes/branches');
const produce = require('./routes/produce');
const inventory = require('./routes/inventory');
const sales = require('./routes/sales');
const credit = require('./routes/credit');
const reports = require('./routes/reports');
const users = require('./routes/users'); // ADD THIS

// Mount routers
app.use('/api/auth', auth);
app.use('/api/branches', branches);
app.use('/api/produce', produce);
app.use('/api/inventory', inventory);
app.use('/api/sales', sales);
app.use('/api/credit', credit);
app.use('/api/reports', reports);
app.use('/api/users', users); // ADD THIS

// Error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(
    PORT,
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`.yellow.bold)
);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    console.log(`Error: ${err.message}`.red);
    server.close(() => process.exit(1));
});