const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

// Initialize app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files with cache disabled for development
app.use(express.static(path.join(__dirname, '../frontend'), {
    setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
    }
}));

// Serve uploaded KTP images statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Default Route: Arahkan root (/) ke onboarding.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/onboarding.html'));
});

// Import routes
const routes = require('./routes');
app.use('/api', routes);

// Basic API Check
app.get('/api/status', (req, res) => {
    res.json({ status: 'success', message: 'E-Wallet Social API is running perfectly!' });
});

// Start Server
app.listen(PORT, () => {
    console.log(`=================================`);
    console.log(`Server is running on port ${PORT}`);
    console.log(`http://localhost:${PORT}`);
    console.log(`=================================`);
});
