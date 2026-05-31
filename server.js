// ========================================================
// LifeBlood Database API Bridge (Node.js Express & MS SQL Server)
// Connects to local SSMS / MS SQL Server and exposes HTTP endpoints.
// ========================================================
// Try to load .env manually if it exists
const fs = require('fs');
const path = require('path');
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split(/\r?\n/).forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let val = match[2] || '';
        // Remove quotes if present
        if (val.length > 0 && val.charAt(0) === '"' && val.charAt(val.length - 1) === '"') {
          val = val.substring(1, val.length - 1);
        } else if (val.length > 0 && val.charAt(0) === "'" && val.charAt(val.length - 1) === "'") {
          val = val.substring(1, val.length - 1);
        }
        process.env[key] = val.trim();
      }
    });
    console.log('📝 Loaded database connection environment from local .env file.');
  }
} catch (err) {
  console.warn('⚠️ Manual .env file parsing failed:', err.message);
}

const express = require('express');
const cors = require('cors');
const sql = require('mssql');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ========================================================
// ⚙️ MICROSOFT SQL SERVER CONFIGURATION
// Customize these settings to match your SSMS local instance!
// ========================================================
const dbConfig = {
  server: process.env.DB_SERVER || 'localhost', // e.g. 'localhost' or 'localhost\\SQLEXPRESS'
  database: process.env.DB_DATABASE || 'lifeblood',
  options: {
    encrypt: false, // Must be false for local SQL Server
    trustServerCertificate: true // Must be true for local development
  },
  // --- AUTHENTICATION OPTIONS ---
  // Option 1: SQL Server Authentication (Standard Login)
  user: process.env.DB_USER || 'sa', // Change this to your SQL login username
  password: process.env.DB_PASSWORD || 'your_password', // Change this to your SQL login password
  
  // Option 2: Windows Authentication (Trusted Connection)
  // If you use Windows Authentication, you can install 'msnodesqlv8' npm package 
  // and set the driver option, or configure your local 'sa' SQL user login in SSMS.
};

// ========================================================
// 🔌 DATABASE CONNECTION BOOTSTRAP
// ========================================================
let pool;

async function connectToDatabase() {
  try {
    console.log('⚡ Attempting connection to MS SQL Server...');
    console.log(`🔌 Target Server: ${dbConfig.server} | Database: ${dbConfig.database}`);
    console.log(`🔑 Login Username: ${dbConfig.user}`);
    
    pool = await sql.connect(dbConfig);
    console.log('✓ Successfully connected to Microsoft SQL Server!');
  } catch (err) {
    console.error('❌ Connection to SQL Server failed!');
    console.error(err.message);
    console.log('\n💡 TIPS TO TROUBLESHOOT:');
    console.log('1. Open SQL Server Configuration Manager and ensure "TCP/IP" is ENABLED under SQL Server Network Configuration.');
    console.log('2. Ensure SQL Server is running (check Services in Windows).');
    console.log('3. Verify that standard "SQL Server Authentication" is enabled in SSMS (Properties -> Security -> SQL Server and Windows Authentication mode).');
    console.log('4. Ensure your "sa" user is active and has the correct password.');
    console.log('5. If using a named instance, set server to: "localhost\\\\SQLEXPRESS" (note the double backslash).\n');
  }
}

connectToDatabase();

// Middleware to ensure DB connection is ready
app.use((req, res, next) => {
  if (!pool) {
    return res.status(503).json({ error: "Database connection is not initialized yet. Please check backend server console." });
  }
  next();
});

// ========================================================
// 🔄 INTERNAL AUTO-AGGREGATOR & FIFO BUSINESS LOGIC
// ========================================================

// Automatically recalculates aggregate totals for a blood type and syncs with lb_inventory
async function syncBagsToInventory(bloodType) {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // 1. Get sum and min expiry date from active bags
    const result = await pool.request()
      .input('bloodType', sql.NVarChar, bloodType)
      .input('today', sql.Date, todayStr)
      .query(`
        SELECT 
          ISNULL(SUM(units), 0) as totalUnits,
          MIN(expiryDate) as earliestExpiry
        FROM lb_blood_bags
        WHERE bloodType = @bloodType AND units > 0 AND expiryDate >= @today
      `);
      
    const totalUnits = result.recordset[0].totalUnits;
    let earliestExpiry = result.recordset[0].earliestExpiry;
    
    if (!earliestExpiry) {
      // Default to today + 45 days if no active bags exist
      const defaultDate = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
      earliestExpiry = defaultDate.toISOString().split('T')[0];
    } else {
      earliestExpiry = new Date(earliestExpiry).toISOString().split('T')[0];
    }
    
    // 2. Check if inventory item already exists
    const checkRes = await pool.request()
      .input('bloodType', sql.NVarChar, bloodType)
      .query('SELECT id FROM lb_inventory WHERE bloodType = @bloodType');
      
    if (checkRes.recordset.length > 0) {
      // Update
      await pool.request()
        .input('bloodType', sql.NVarChar, bloodType)
        .input('units', sql.Int, totalUnits)
        .input('expiry', sql.Date, earliestExpiry)
        .query('UPDATE lb_inventory SET unitsAvailable = @units, expiryDate = @expiry WHERE bloodType = @bloodType');
    } else {
      // Insert
      const newId = Math.random().toString(36).substring(2, 11);
      await pool.request()
        .input('id', sql.NVarChar, newId)
        .input('bloodType', sql.NVarChar, bloodType)
        .input('units', sql.Int, totalUnits)
        .input('expiry', sql.Date, earliestExpiry)
        .query('INSERT INTO lb_inventory (id, bloodType, unitsAvailable, expiryDate) VALUES (@id, @bloodType, @units, @expiry)');
    }
    console.log(`⚙️ Sync aggregate complete for group ${bloodType}: Total stock is ${totalUnits} Units.`);
  } catch (err) {
    console.error('Failed to sync bags to inventory aggregate:', err.message);
  }
}

// Consumes blood bags using clinical FIFO (First-In, First-Out)
async function deductBagsFIFO(bloodType, quantity) {
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const todayStr = new Date().toISOString().split('T')[0];
    
    // 1. Fetch active bags sorted by expiry date ascending
    const request = new sql.Request(transaction);
    const result = await request
      .input('bloodType', sql.NVarChar, bloodType)
      .input('today', sql.Date, todayStr)
      .query(`
        SELECT id, units, expiryDate 
        FROM lb_blood_bags 
        WHERE bloodType = @bloodType AND units > 0 AND expiryDate >= @today 
        ORDER BY expiryDate ASC
      `);
      
    let remainingToDeduct = quantity;
    const bagsToUpdate = [];
    const bagsToDelete = [];
    
    for (const bag of result.recordset) {
      if (remainingToDeduct <= 0) break;
      
      if (bag.units <= remainingToDeduct) {
        remainingToDeduct -= bag.units;
        bagsToDelete.push(bag.id);
      } else {
        const newUnits = bag.units - remainingToDeduct;
        remainingToDeduct = 0;
        bagsToUpdate.push({ id: bag.id, units: newUnits });
      }
    }
    
    // 2. Perform updates
    for (const bag of bagsToUpdate) {
      const updateReq = new sql.Request(transaction);
      await updateReq
        .input('id', sql.NVarChar, bag.id)
        .input('units', sql.Int, bag.units)
        .query('UPDATE lb_blood_bags SET units = @units WHERE id = @id');
    }
    
    // 3. Perform deletions (or set to 0)
    for (const bagId of bagsToDelete) {
      const deleteReq = new sql.Request(transaction);
      await deleteReq
        .input('id', sql.NVarChar, bagId)
        .query('DELETE FROM lb_blood_bags WHERE id = @id');
    }
    
    await transaction.commit();
    console.log(`🎯 FIFO Deduction completed. Consumed ${quantity} units of group ${bloodType}.`);
    
    // 4. Update inventory aggregate
    await syncBagsToInventory(bloodType);
  } catch (err) {
    await transaction.rollback();
    console.error('FIFO stock deduction failed:', err.message);
    throw err;
  }
}

// ========================================================
// 📡 HTTP REST API ENDPOINTS
// ========================================================

// 1. GET Stats
app.get('/api/stats', async (req, res) => {
  try {
    const donors = await pool.request().query('SELECT COUNT(*) as cnt FROM lb_donors');
    const donations = await pool.request().query('SELECT ISNULL(SUM(units), 0) as total FROM lb_donations');
    const requests = await pool.request().query("SELECT COUNT(*) as cnt FROM lb_requests WHERE status = 'pending'");
    const inventory = await pool.request().query('SELECT ISNULL(SUM(unitsAvailable), 0) as total FROM lb_inventory');
    
    res.json({
      totalDonors: donors.recordset[0].cnt,
      totalDonations: donations.recordset[0].total,
      pendingRequests: requests.recordset[0].cnt,
      totalUnits: inventory.recordset[0].total
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Donors CRUD
app.get('/api/donors', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_donors ORDER BY name ASC');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/donors', async (req, res) => {
  const { name, bloodType, contact, dob, eligibility } = req.body;
  const newDonorId = Math.random().toString(36).substring(2, 11);
  const transaction = new sql.Transaction(pool);
  
  try {
    await transaction.begin();
    
    // A. Insert donor
    const req1 = new sql.Request(transaction);
    await req1
      .input('id', sql.NVarChar, newDonorId)
      .input('name', sql.NVarChar, name)
      .input('bloodType', sql.NVarChar, bloodType)
      .input('contact', sql.NVarChar, contact)
      .input('dob', sql.Date, dob)
      .input('eligibility', sql.NVarChar, eligibility || 'eligible')
      .query('INSERT INTO lb_donors (id, name, bloodType, contact, dob, eligibility) VALUES (@id, @name, @bloodType, @contact, @dob, @eligibility)');
      
    // B. Automatically log a linked donation of 1 unit
    const newDonationId = Math.random().toString(36).substring(2, 11);
    const today = new Date().toISOString().split('T')[0];
    const req2 = new sql.Request(transaction);
    await req2
      .input('id', sql.NVarChar, newDonationId)
      .input('donorId', sql.NVarChar, newDonorId)
      .input('hospitalId', sql.NVarChar, '1') // Default hospital
      .input('units', sql.Int, 1)
      .input('date', sql.Date, today)
      .query('INSERT INTO lb_donations (id, donorId, hospitalId, units, date) VALUES (@id, @donorId, @hospitalId, @units, @date)');
      
    // C. Automatically create a physical Blood Bag
    const newBagId = `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const expiry = new Date(Date.now() + 42 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const req3 = new sql.Request(transaction);
    await req3
      .input('id', sql.NVarChar, newBagId)
      .input('bloodType', sql.NVarChar, bloodType)
      .input('donorId', sql.NVarChar, newDonorId)
      .input('donorName', sql.NVarChar, name)
      .input('source', sql.NVarChar, 'donation')
      .input('units', sql.Int, 1)
      .input('donationDate', sql.Date, today)
      .input('expiryDate', sql.Date, expiry)
      .query('INSERT INTO lb_blood_bags (id, bloodType, donorId, donorName, source, units, donationDate, expiryDate) VALUES (@id, @bloodType, @donorId, @donorName, @source, @units, @donationDate, @expiryDate)');
      
    await transaction.commit();
    
    // D. Re-calculate inventory stock in the background
    await syncBagsToInventory(bloodType);
    
    res.json({ id: newDonorId, name, bloodType, contact, dob, eligibility });
  } catch (err) {
    await transaction.rollback();
    res.status(500).json({ error: err.message });
  }
});

// 3. Hospitals
app.get('/api/hospitals', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_hospitals');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Requests CRUD
app.get('/api/requests', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_requests ORDER BY createdAt DESC');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/requests', async (req, res) => {
  const { hospitalId, bloodType, quantity, urgency } = req.body;
  const newId = Math.random().toString(36).substring(2, 11);
  
  try {
    // New requests enter as pending by default
    await pool.request()
      .input('id', sql.NVarChar, newId)
      .input('hospitalId', sql.NVarChar, hospitalId)
      .input('bloodType', sql.NVarChar, bloodType)
      .input('quantity', sql.Int, quantity)
      .input('urgency', sql.NVarChar, urgency || 'normal')
      .input('status', sql.NVarChar, 'pending')
      .query('INSERT INTO lb_requests (id, hospitalId, bloodType, quantity, urgency, status) VALUES (@id, @hospitalId, @bloodType, @quantity, @urgency, @status)');
      
    res.json({ id: newId, hospitalId, bloodType, quantity, urgency, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/requests/:id', async (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  
  try {
    // 1. Fetch current status of this request
    const check = await pool.request()
      .input('id', sql.NVarChar, id)
      .query('SELECT status, bloodType, quantity FROM lb_requests WHERE id = @id');
      
    if (check.recordset.length === 0) {
      return res.status(404).json({ error: "Request log not found" });
    }
    
    const current = check.recordset[0];
    
    // 2. Check for transition states
    // A. Transitioning from pending/rejected to APPROVED: Deduct stock FIFO!
    if (updates.status === 'approved' && current.status !== 'approved') {
      // Perform FIFO stock deduction
      await deductBagsFIFO(current.bloodType, current.quantity);
    }
    
    // B. Transitioning from APPROVED to pending/rejected: Replenish stock aggregate!
    if (current.status === 'approved' && updates.status && updates.status !== 'approved') {
      // To replenish, we create a name-linked procurement replenishment batch bag
      const newBagId = `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const today = new Date().toISOString().split('T')[0];
      const expiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      await pool.request()
        .input('id', sql.NVarChar, newBagId)
        .input('bloodType', sql.NVarChar, current.bloodType)
        .input('source', sql.NVarChar, 'procurement')
        .input('units', sql.Int, current.quantity)
        .input('donationDate', sql.Date, today)
        .input('expiryDate', sql.Date, expiry)
        .input('supplier', sql.NVarChar, 'Replenishment Batch')
        .query('INSERT INTO lb_blood_bags (id, bloodType, source, units, donationDate, expiryDate, supplier) VALUES (@id, @bloodType, @source, @units, @donationDate, @expiryDate, @supplier)');
        
      await syncBagsToInventory(current.bloodType);
    }
    
    // 3. Update the request status
    const request = pool.request().input('id', sql.NVarChar, id);
    let setClause = [];
    
    if (updates.status) {
      request.input('status', sql.NVarChar, updates.status);
      setClause.push('status = @status');
    }
    if (updates.urgency) {
      request.input('urgency', sql.NVarChar, updates.urgency);
      setClause.push('urgency = @urgency');
    }
    
    if (setClause.length === 0) {
      return res.json({ message: "No updates provided" });
    }
    
    await request.query(`UPDATE lb_requests SET ${setClause.join(', ')} WHERE id = @id`);
    res.json({ message: "Request updated successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/requests/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.request().input('id', sql.NVarChar, id).query('DELETE FROM lb_requests WHERE id = @id');
    res.json({ message: "Request log deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Inventory
app.get('/api/inventory', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_inventory ORDER BY bloodType ASC');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Adjust Inventory manually or via external orders
app.post('/api/inventory/adjust', async (req, res) => {
  const { bloodType, amount } = req.body;
  try {
    if (amount > 0) {
      // Add procurement bag
      const newBagId = `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const today = new Date().toISOString().split('T')[0];
      const expiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      await pool.request()
        .input('id', sql.NVarChar, newBagId)
        .input('bloodType', sql.NVarChar, bloodType)
        .input('source', sql.NVarChar, 'procurement')
        .input('units', sql.Int, amount)
        .input('donationDate', sql.Date, today)
        .input('expiryDate', sql.Date, expiry)
        .input('supplier', sql.NVarChar, 'Red Cross Blood Services')
        .query('INSERT INTO lb_blood_bags (id, bloodType, source, units, donationDate, expiryDate, supplier) VALUES (@id, @bloodType, @source, @units, @donationDate, @expiryDate, @supplier)');
        
      await syncBagsToInventory(bloodType);
    } else if (amount < 0) {
      // Deduct FIFO
      await deductBagsFIFO(bloodType, Math.abs(amount));
    }
    res.json({ message: "Inventory adjusted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/inventory/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const check = await pool.request().input('id', sql.NVarChar, id).query('SELECT bloodType FROM lb_inventory WHERE id = @id');
    if (check.recordset.length > 0) {
      const type = check.recordset[0].bloodType;
      await pool.request().input('id', sql.NVarChar, id).query('DELETE FROM lb_inventory WHERE id = @id');
      // Wipe associated bags
      await pool.request().input('type', sql.NVarChar, type).query('DELETE FROM lb_blood_bags WHERE bloodType = @type');
    }
    res.json({ message: "Inventory group deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Detailed Blood Bags CRUD
app.get('/api/bags', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_blood_bags ORDER5 BY expiryDate ASC');
    res.json(result.recordset);
  } catch (err) {
    // Correct fallback syntax
    try {
      const res2 = await pool.request().query('SELECT * FROM lb_blood_bags ORDER BY expiryDate ASC');
      res.json(res2.recordset);
    } catch (e2) {
      res.status(500).json({ error: err.message });
    }
  }
});

app.post('/api/bags', async (req, res) => {
  const { bloodType, source, donorName, supplier, units, donationDate, expiryDate } = req.body;
  const newId = `BAG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  
  try {
    await pool.request()
      .input('id', sql.NVarChar, newId)
      .input('bloodType', sql.NVarChar, bloodType)
      .input('source', sql.NVarChar, source)
      .input('donorName', sql.NVarChar, donorName || null)
      .input('supplier', sql.NVarChar, supplier || null)
      .input('units', sql.Int, units)
      .input('donationDate', sql.Date, donationDate)
      .input('expiryDate', sql.Date, expiryDate)
      .query('INSERT INTO lb_blood_bags (id, bloodType, source, donorName, supplier, units, donationDate, expiryDate) VALUES (@id, @bloodType, @source, @donorName, @supplier, @units, @donationDate, @expiryDate)');
      
    await syncBagsToInventory(bloodType);
    res.json({ id: newId, bloodType, source, donorName, supplier, units, donationDate, expiryDate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/bags/:id', async (req, res) => {
  const { id } = req.params;
  const { units, expiryDate } = req.body;
  
  try {
    const check = await pool.request().input('id', sql.NVarChar, id).query('SELECT bloodType FROM lb_blood_bags WHERE id = @id');
    if (check.recordset.length === 0) {
      return res.status(404).json({ error: "Physical bag not found" });
    }
    
    const type = check.recordset[0].bloodType;
    await pool.request()
      .input('id', sql.NVarChar, id)
      .input('units', sql.Int, units)
      .input('expiryDate', sql.Date, expiryDate)
      .query('UPDATE lb_blood_bags SET units = @units, expiryDate = @expiryDate WHERE id = @id');
      
    await syncBagsToInventory(type);
    res.json({ message: "Physical bag updated successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bags/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const check = await pool.request().input('id', sql.NVarChar, id).query('SELECT bloodType FROM lb_blood_bags WHERE id = @id');
    if (check.recordset.length > 0) {
      const type = check.recordset[0].bloodType;
      await pool.request().input('id', sql.NVarChar, id).query('DELETE FROM lb_blood_bags WHERE id = @id');
      await syncBagsToInventory(type);
    }
    res.json({ message: "Physical bag discarded successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Donations Logs
app.get('/api/donations', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_donations ORDER BY date DESC');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/donations', async (req, res) => {
  const { donorId, hospitalId, units, date } = req.body;
  const newId = Math.random().toString(36).substring(2, 11);
  try {
    await pool.request()
      .input('id', sql.NVarChar, newId)
      .input('donorId', sql.NVarChar, donorId)
      .input('hospitalId', sql.NVarChar, hospitalId)
      .input('units', sql.Int, units)
      .input('date', sql.Date, date)
      .query('INSERT INTO lb_donations (id, donorId, hospitalId, units, date) VALUES (@id, @donorId, @hospitalId, @units, @date)');
    res.json({ id: newId, donorId, hospitalId, units, date });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/donations/:id', async (req, res) => {
  const { id } = req.params;
  const { donorId, hospitalId, units, date } = req.body;
  try {
    await pool.request()
      .input('id', sql.NVarChar, id)
      .input('donorId', sql.NVarChar, donorId)
      .input('hospitalId', sql.NVarChar, hospitalId)
      .input('units', sql.Int, units)
      .input('date', sql.Date, date)
      .query('UPDATE lb_donations SET donorId = @donorId, hospitalId = @hospitalId, units = @units, date = @date WHERE id = @id');
    res.json({ message: "Donation log entry updated" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/donations/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.request().input('id', sql.NVarChar, id).query('DELETE FROM lb_donations WHERE id = @id');
    res.json({ message: "Donation record deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Staff Management
app.get('/api/staff', async (req, res) => {
  try {
    const result = await pool.request().query('SELECT * FROM lb_staff ORDER BY name ASC');
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/staff', async (req, res) => {
  const { name, role, department, salary } = req.body;
  const newId = Math.random().toString(36).substring(2, 11);
  try {
    await pool.request()
      .input('id', sql.NVarChar, newId)
      .input('name', sql.NVarChar, name)
      .input('role', sql.NVarChar, role)
      .input('department', sql.NVarChar, department)
      .input('salary', sql.Int, salary)
      .query('INSERT INTO lb_staff (id, name, role, department, salary) VALUES (@id, @name, @role, @department, @salary)');
    res.json({ id: newId, name, role, department, salary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/staff/:id', async (req, res) => {
  const { id } = req.params;
  const { name, role, department, salary } = req.body;
  try {
    await pool.request()
      .input('id', sql.NVarChar, id)
      .input('name', sql.NVarChar, name)
      .input('role', sql.NVarChar, role)
      .input('department', sql.NVarChar, department)
      .input('salary', sql.Int, salary)
      .query('UPDATE lb_staff SET name = @name, role = @role, department = @department, salary = @salary WHERE id = @id');
    res.json({ message: "Staff record updated" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/staff/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.request().input('id', sql.NVarChar, id).query('DELETE FROM lb_staff WHERE id = @id');
    res.json({ message: "Staff record removed" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// START EXPRESS PORTAL
app.listen(PORT, () => {
  console.log(`\n========================================================`);
  console.log(`✓ LifeBlood Express DB Server Running locally on port ${PORT}!`);
  console.log(`📡 URL API Endpoint: http://localhost:${PORT}/api`);
  console.log(`========================================================\n`);
});
