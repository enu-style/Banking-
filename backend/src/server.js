require('dotenv').config();
const express = require('express');
const prisma = require('./config/prisma');

const app = express();
const PORT = process.env.PORT || 5000;

app.get('/api/health', async (req, res) => {
  try {
    const [users, accounts] = await Promise.all([
      prisma.user.count(),
      prisma.account.count(),
    ]);
    res.json({ success: true, database: 'connected', users, accounts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, database: 'unreachable' });
  }
});

app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
