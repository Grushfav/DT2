require('dotenv').config()
const express = require('express')
const cors = require('cors')
const bodyParser = require('body-parser')
const multer = require('multer')
const db = require('./db')
const auth = require('./auth')
const storage = require('./storage')
const emailModule = require('./email')
const http = require('http')
const { Server } = require('socket.io')
const path = require('path')
const fs = require('fs')
const travelBuddy = require('./lib/travelBuddy')
const { logAdminActivity, testimonialAction, requestAction } = require('./lib/adminActivityLog')

// Debug: Check if email module loaded correctly
if (!emailModule || !emailModule.sendLeadNotification) {
  console.error('Email module not loaded correctly:', emailModule)
}

const app = express()
const PORT = process.env.PORT || 4000
const ADMIN_KEY = process.env.ADMIN_KEY || 'secret-admin-key'

app.use(cors())
app.use(bodyParser.json())

// Legacy admin key check (for backward compatibility)
function requireAdmin(req, res, next) {
  const key = req.header('x-admin-key')
  const token = req.header('Authorization')?.replace('Bearer ', '')
  
  // JWT admin (valid token)
  if (token) {
    const decoded = auth.verifyToken(token)
    if (decoded && decoded.role === 'admin') {
      req.user = decoded
      return next()
    }
  }

  // Admin key (also used when JWT is expired but key is sent)
  if (key && key === ADMIN_KEY) {
    // Set a minimal user object for admin key authentication
    req.user = { id: null, role: 'admin', isAdmin: true }
    return next()
  }
  
  return res.status(401).json({ error: 'Unauthorized' })
}

function getAuthUser(req) {
  const token = req.header('Authorization')?.replace('Bearer ', '')
  if (!token) return null
  try {
    return auth.verifyToken(token)
  } catch {
    return null
  }
}

function requireAuth(req, res, next) {
  const authUser = getAuthUser(req)
  if (!authUser) {
    return res.status(401).json({ error: 'Authentication required' })
  }
  req.authUser = authUser
  next()
}

function sameUserId(a, b) {
  if (a == null || b == null) return false
  return String(a) === String(b)
}

function canAccessDraft(draft, authUser) {
  if (!draft || !authUser) return false
  if (authUser.role === 'admin') return true
  return sameUserId(draft.user_id, authUser.id)
}

function resolveLeadUserId(req) {
  const authUser = getAuthUser(req)
  if (authUser) return authUser.id
  return null
}

// Posts endpoints
// posts endpoints (JSON DB)
app.get('/api/posts', async (req, res) => {
  const rows = await db.all('posts')
  res.json(rows.sort((a,b)=> (b.id||0)-(a.id||0)))
})

app.post('/api/posts', requireAdmin, async (req, res) => {
  try {
    const { title, slug, content } = req.body
    if (!title || !slug) {
      return res.status(400).json({ error: 'Title and slug are required' })
    }
    const row = await db.insert('posts', { title, slug, content: content || '' })
    res.json({ id: row.id })
  } catch (error) {
    console.error('Create post error:', error)
    if (error.code === '23505') {
      return res.status(400).json({ error: 'A post with this slug already exists' })
    }
    res.status(500).json({ error: 'Failed to create post', detail: error.message })
  }
})

app.put('/api/posts/:id', requireAdmin, async (req, res) => {
  const { id } = req.params
  const { title, slug, content } = req.body
  await db.update('posts', id, { title, slug, content })
  res.json({ ok: true })
})

app.delete('/api/posts/:id', requireAdmin, async (req, res) => {
  const { id } = req.params
  await db.remove('posts', id)
  res.json({ ok: true })
})

// Packages endpoints
app.get('/api/packages', async (req, res) => {
  try {
    const rows = await db.all('packages')
    // Parse images JSON and ensure backward compatibility
    const packages = rows.map(pkg => {
      let images = []
      if (pkg.images) {
        try {
          images = typeof pkg.images === 'string' ? JSON.parse(pkg.images) : pkg.images
        } catch (e) {
          images = []
        }
      }
      // If no images array but has legacy img field, use that
      if (images.length === 0 && pkg.img) {
        images = [pkg.img]
      }
      // Parse inclusions JSONB if it's a string
      let inclusions = pkg.inclusions
      if (inclusions && typeof inclusions === 'string') {
        try {
          inclusions = JSON.parse(inclusions)
        } catch (e) {
          inclusions = { flights: true, hotel: true, meal: false, vehicle: false } // Default fallback
        }
      }
      // If no inclusions, use default
      if (!inclusions || typeof inclusions !== 'object') {
        inclusions = { flights: true, hotel: true, meal: false, vehicle: false }
      }
      
      return {
        ...pkg,
        images: images,
        img: images[0] || pkg.img || null, // Ensure img field is set
        inclusions: inclusions // Ensure inclusions is always an object
      }
    })
    res.json(packages.sort((a,b)=> (a.id||0)-(b.id||0)))
  } catch (error) {
    console.error('Get packages error:', error)
    res.status(500).json({ error: 'Failed to fetch packages' })
  }
})

app.post('/api/packages', requireAdmin, async (req, res) => {
  try {
    const { code, title, nights, price, img, images, trip_details, inclusions } = req.body
    
    // Validate images array (minimum 1 image, recommended 7+)
    let imageArray = []
    if (Array.isArray(images) && images.length > 0) {
      if (images.length < 1) {
        return res.status(400).json({ error: 'At least 1 image is required' })
      }
      imageArray = images
    } else if (img) {
      // Legacy single image support
      imageArray = [img]
    } else {
      return res.status(400).json({ error: 'At least 1 image is required' })
    }
    
    // Process inclusions - default to Flights + Hotel if not provided
    let inclusionsData = inclusions || { flights: true, hotel: true, meal: false, vehicle: false }
    
    const row = await db.insert('packages', { 
      code, 
      title, 
      nights, 
      price, 
      trip_details: trip_details || null,
      inclusions: inclusionsData, // Store as JSONB
      img: imageArray[0] || null, // Legacy field
      images: imageArray // Send as array - Supabase will handle JSONB conversion
    })
    await logAdminActivity(db, req, {
      action: 'create',
      entityType: 'package',
      entityId: row.id,
      summary: `Created package ${code || title || row.id}`,
      details: { code, title },
    })
    res.json({ id: row.id })
  } catch (error) {
    console.error('Create package error:', error)
    res.status(500).json({ error: 'Failed to create package', detail: error.message })
  }
})

app.put('/api/packages/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { code, title, nights, price, img, images, trip_details, inclusions } = req.body
    
    // Handle images - always update if provided
    let imageArray = []
    if (Array.isArray(images)) {
      // If images array is provided, use it (even if empty, we'll validate)
      imageArray = images.filter(img => img && (typeof img === 'string' ? img.trim() !== '' : true))
    } else if (img && img.trim() !== '') {
      // Fallback to single img field
      imageArray = [img]
    }
    
    // Validate: require at least 1 image
    if (imageArray.length < 1) {
      return res.status(400).json({ error: 'At least 1 image is required' })
    }
    
    // Process inclusions - preserve existing if not provided, otherwise use new value
    let inclusionsData = inclusions
    if (inclusionsData === undefined) {
      // If not provided, try to get existing from database
      const existing = await db.get('packages', id)
      inclusionsData = existing?.inclusions || { flights: true, hotel: true, meal: false, vehicle: false }
    }
    
    const updateData = { 
      code, 
      title, 
      nights, 
      price,
      trip_details: trip_details !== undefined ? trip_details : null,
      inclusions: inclusionsData, // Store as JSONB
      img: imageArray[0], // Legacy field - always set first image
      images: imageArray // Send as array - Supabase will handle JSONB conversion
    }
    
    await db.update('packages', id, updateData)
    await logAdminActivity(db, req, {
      action: 'update',
      entityType: 'package',
      entityId: id,
      summary: `Updated package ${code || title || id}`,
      details: { code, title },
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Update package error:', error)
    res.status(500).json({ error: 'Failed to update package', detail: error.message })
  }
})

app.delete('/api/packages/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const existing = await db.get('packages', id)
    await db.remove('packages', id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'package',
      entityId: id,
      summary: `Deleted package ${existing?.code || existing?.title || id}`,
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Delete package error:', error)
    res.status(500).json({ error: 'Failed to delete package' })
  }
})

// Crazy Deals endpoints
app.get('/api/crazy-deals', async (req, res) => {
  try {
    const rows = await db.all('crazy_deals')
    // Filter active deals that haven't expired
    const now = new Date()
    const active = rows
      .filter(d => d.active && new Date(d.end_date) > now)
      .sort((a, b) => new Date(a.end_date) - new Date(b.end_date))
    res.json(active)
  } catch (error) {
    console.error('Get deals error:', error)
    res.status(500).json({ error: 'Failed to fetch deals' })
  }
})

app.get('/api/crazy-deals/all', requireAdmin, async (req, res) => {
  try {
    const rows = await db.all('crazy_deals')
    res.json(rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
  } catch (error) {
    console.error('Get all deals error:', error)
    res.status(500).json({ error: 'Failed to fetch deals' })
  }
})

app.post('/api/crazy-deals', requireAdmin, async (req, res) => {
  try {
    const { title, subtitle, discount_percent, end_date, active } = req.body
    const row = await db.insert('crazy_deals', {
      title,
      subtitle: subtitle || null,
      discount_percent: discount_percent || null,
      end_date,
      active: active !== undefined ? active : true
    })
    await logAdminActivity(db, req, {
      action: 'create',
      entityType: 'crazy_deal',
      entityId: row.id,
      summary: `Created crazy deal "${title}"`,
    })
    res.json({ id: row.id, ...row })
  } catch (error) {
    console.error('Create deal error:', error)
    res.status(500).json({ error: 'Failed to create deal' })
  }
})

app.put('/api/crazy-deals/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { title, subtitle, discount_percent, end_date, active } = req.body
    await db.update('crazy_deals', id, {
      title,
      subtitle,
      discount_percent,
      end_date,
      active
    })
    await logAdminActivity(db, req, {
      action: 'update',
      entityType: 'crazy_deal',
      entityId: id,
      summary: `Updated crazy deal "${title || id}"`,
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Update deal error:', error)
    res.status(500).json({ error: 'Failed to update deal' })
  }
})

app.delete('/api/crazy-deals/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const existing = await db.get('crazy_deals', id)
    await db.remove('crazy_deals', id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'crazy_deal',
      entityId: id,
      summary: `Deleted crazy deal "${existing?.title || id}"`,
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Delete deal error:', error)
    res.status(500).json({ error: 'Failed to delete deal' })
  }
})

// Affordable Destinations endpoints
app.get('/api/affordable-destinations', async (req, res) => {
  try {
    const rows = await db.all('affordable_destinations')
    const active = rows
      .filter(d => d.active)
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    res.json(active)
  } catch (error) {
    console.error('Get destinations error:', error)
    res.status(500).json({ error: 'Failed to fetch destinations' })
  }
})

app.get('/api/affordable-destinations/all', requireAdmin, async (req, res) => {
  try {
    const rows = await db.all('affordable_destinations')
    res.json(rows.sort((a, b) => (a.display_order || 0) - (b.display_order || 0)))
  } catch (error) {
    console.error('Get all destinations error:', error)
    res.status(500).json({ error: 'Failed to fetch destinations' })
  }
})

app.post('/api/affordable-destinations', requireAdmin, async (req, res) => {
  try {
    const { country, city, price, display_order, active } = req.body
    const row = await db.insert('affordable_destinations', {
      country,
      city,
      price,
      display_order: display_order || 0,
      active: active !== undefined ? active : true
    })
    await logAdminActivity(db, req, {
      action: 'create',
      entityType: 'destination',
      entityId: row.id,
      summary: `Created destination ${country}, ${city}`,
    })
    res.json({ id: row.id, ...row })
  } catch (error) {
    console.error('Create destination error:', error)
    res.status(500).json({ error: 'Failed to create destination' })
  }
})

app.put('/api/affordable-destinations/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { country, city, price, display_order, active } = req.body
    await db.update('affordable_destinations', id, {
      country,
      city,
      price,
      display_order,
      active
    })
    await logAdminActivity(db, req, {
      action: 'update',
      entityType: 'destination',
      entityId: id,
      summary: `Updated destination ${country}, ${city}`,
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Update destination error:', error)
    res.status(500).json({ error: 'Failed to update destination' })
  }
})

app.delete('/api/affordable-destinations/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const existing = await db.get('affordable_destinations', id)
    await db.remove('affordable_destinations', id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'destination',
      entityId: id,
      summary: `Deleted destination ${existing?.country || ''}, ${existing?.city || id}`,
    })
    res.json({ ok: true })
  } catch (error) {
    console.error('Delete destination error:', error)
    res.status(500).json({ error: 'Failed to delete destination' })
  }
})

// Authentication endpoints
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName, name, phone, gender, age_range } = req.body
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }
    
    // Require either firstName/lastName OR name (for backward compatibility)
    if (!firstName && !lastName && !name) {
      return res.status(400).json({ error: 'First name and last name are required' })
    }
    
    // Validate age_range if provided
    const validAgeRanges = ['12-18', '19-29', '30-39', '40-49', '50-59', '60-69', '70-79']
    if (age_range && !validAgeRanges.includes(age_range)) {
      return res.status(400).json({ error: 'Invalid age range' })
    }
    
    // Validate gender if provided
    const validGenders = ['male', 'female', 'other', 'prefer_not_to_say']
    if (gender && !validGenders.includes(gender)) {
      return res.status(400).json({ error: 'Invalid gender' })
    }
    
    // Check if user already exists
    const users = await db.all('users')
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'User already exists' })
    }
    
    // Build name fields - prefer firstName/lastName, fallback to name
    const finalFirstName = firstName || (name ? name.split(' ')[0] : '')
    const finalLastName = lastName || (name ? name.split(' ').slice(1).join(' ') : '')
    const fullName = name || `${finalFirstName} ${finalLastName}`.trim()
    
    // Hash password and create user
    const password_hash = await auth.hashPassword(password)
    const user = await db.insert('users', {
      email,
      password_hash,
      name: fullName,
      first_name: finalFirstName || null,
      last_name: finalLastName || null,
      phone: phone || null,
      gender: gender || null,
      age_range: age_range || null,
      role: 'user'
    })
    
    // Generate token
    const token = auth.generateToken(user)
    
    // Remove password hash from response
    const { password_hash: _, ...userWithoutPassword } = user
    
    res.json({
      user: userWithoutPassword,
      token
    })
  } catch (error) {
    console.error('Register error:', error)
    res.status(500).json({ error: 'Registration failed' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }
    
    const user = await auth.authenticateUser(email, password)
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }
    
    const token = auth.generateToken(user)
    
    res.json({
      user,
      token
    })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Login failed' })
  }
})

app.get('/api/auth/me', auth.requireAuth, async (req, res) => {
  try {
    const user = await db.get('users', req.user.id)
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    
    const { password_hash, ...userWithoutPassword } = user
    res.json({ user: userWithoutPassword })
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ error: 'Failed to get user' })
  }
})

// Users endpoint (admin only)
app.get('/api/users', requireAdmin, async (req, res) => {
  try {
    let users = []
    try {
      users = await db.all('users')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Users table does not exist yet.')
        return res.json([])
      }
      throw dbError
    }
    
    // Remove password hashes from response
    const usersWithoutPasswords = users.map(({ password_hash, ...user }) => user)
    
    res.json(usersWithoutPasswords)
  } catch (error) {
    console.error('Get users error:', error)
    res.status(500).json({ error: 'Failed to get users' })
  }
})

app.post('/api/users/admin', requireAdmin, async (req, res) => {
  try {
    const { email, password, firstName, lastName, name, phone } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' })
    }
    if (!firstName && !lastName && !name) {
      return res.status(400).json({ error: 'First name and last name are required' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const users = await db.all('users')
    if (users.find(u => u.email && String(u.email).toLowerCase() === normalizedEmail)) {
      return res.status(400).json({ error: 'A user with this email already exists' })
    }

    const finalFirstName = firstName || (name ? name.split(' ')[0] : '')
    const finalLastName = lastName || (name ? name.split(' ').slice(1).join(' ') : '')
    const fullName = (name || `${finalFirstName} ${finalLastName}`).trim()

    const password_hash = await auth.hashPassword(password)
    const user = await db.insert('users', {
      email: normalizedEmail,
      password_hash,
      name: fullName,
      first_name: finalFirstName || null,
      last_name: finalLastName || null,
      phone: phone || null,
      role: 'admin'
    })

    const { password_hash: _, ...userWithoutPassword } = user
    await logAdminActivity(db, req, {
      action: 'create',
      entityType: 'admin_user',
      entityId: user.id,
      summary: `Created admin user ${user.email}`,
      details: { email: user.email, name: fullName },
    })
    res.status(201).json(userWithoutPassword)
  } catch (error) {
    console.error('Create admin user error:', error)
    res.status(500).json({ error: 'Failed to create admin user' })
  }
})

app.get('/api/admin/activity', requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500)
    const entityType = req.query.entityType || null
    const action = req.query.action || null

    let logs = []
    try {
      logs = await db.all('admin_activity_logs')
    } catch (dbError) {
      if (dbError.message?.includes('does not exist') || dbError.message?.includes('Invalid table')) {
        return res.json([])
      }
      throw dbError
    }

    if (entityType) {
      logs = logs.filter((l) => l.entity_type === entityType)
    }
    if (action) {
      logs = logs.filter((l) => l.action === action)
    }

    logs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    res.json(logs.slice(0, limit))
  } catch (error) {
    console.error('Get admin activity error:', error)
    res.status(500).json({ error: 'Failed to get activity log' })
  }
})

// Configure multer for file uploads (memory storage)
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
})

// Image upload endpoint
app.post('/api/upload', requireAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' })
    }

    const { bucket = 'images', folder = 'packages' } = req.body
    const fileExtension = req.file.originalname.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExtension}`
    const filePath = `${folder}/${fileName}`

    const result = await storage.uploadFile(
      bucket,
      filePath,
      req.file.buffer,
      {
        contentType: req.file.mimetype,
        upsert: false
      }
    )

    res.json({
      url: result.url,
      path: result.path,
      fileName: fileName
    })
  } catch (error) {
    console.error('Upload error:', error)
    res.status(500).json({ error: 'Upload failed: ' + error.message })
  }
})

// List images endpoint
app.get('/api/images', requireAdmin, async (req, res) => {
  try {
    const { bucket = 'images', folder = 'packages' } = req.query
    const files = await storage.listFiles(bucket, folder)
    
    const filesWithUrls = files.map(file => ({
      name: file.name,
      url: storage.getPublicUrl(bucket, `${folder}/${file.name}`),
      size: file.metadata?.size || 0,
      updated: file.updated_at
    }))

    res.json(filesWithUrls)
  } catch (error) {
    console.error('List images error:', error)
    res.status(500).json({ error: 'Failed to list images' })
  }
})

// Delete image endpoint
app.delete('/api/images', requireAdmin, async (req, res) => {
  try {
    const { bucket = 'images', path } = req.body
    
    if (!path) {
      return res.status(400).json({ error: 'Path is required' })
    }

    await storage.deleteFile(bucket, path)
    res.json({ ok: true })
  } catch (error) {
    console.error('Delete image error:', error)
    res.status(500).json({ error: 'Failed to delete image' })
  }
})

// Create HTTP server and Socket.IO (must be before endpoints that use io)
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
})

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id)

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id)
  })
})

// Lead submission endpoint (sends email notification and creates request)
app.post('/api/leads', async (req, res) => {
  try {
    const { name, phone, email: userEmail, service, notes, packageCode, userId, formPayload } = req.body
    const resolvedUserId = resolveLeadUserId(req)
    if (userId && resolvedUserId && !sameUserId(userId, resolvedUserId)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    
    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone number are required' })
    }

    const phoneDigits = String(phone).replace(/\D/g, '')
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please enter a valid phone number' })
    }

    if (userEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(userEmail).trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address' })
    }

    // Send email notification (fail gracefully if email not configured)
    let emailResult = { success: false, error: 'Email not configured' }
    try {
      emailResult = await emailModule.sendLeadNotification({
        name,
        phone,
        email: userEmail,
        service,
        notes,
        packageCode
      })
    } catch (emailError) {
      console.error('Email notification error:', emailError)
      // Continue even if email fails
    }

    if (!emailResult.success) {
      console.warn('Email notification failed:', emailResult.error || 'Email not configured')
      // Still return success to user, but log the error
    }

    // Create request for ALL submissions (logged-in and guest users) - fail silently if table doesn't exist
    let requestId = null
    try {
      // Determine request type based on service
      let requestType = 'booking'
      if (packageCode) {
        requestType = 'package'
      } else if (service && typeof service === 'string') {
        const serviceLower = service.toLowerCase()
        if (serviceLower.includes('passport')) {
          requestType = 'passport'
        } else if (serviceLower.includes('visa')) {
          requestType = 'visa'
        }
      }
      
      const request = await db.insert('requests', {
        user_id: resolvedUserId ? parseInt(resolvedUserId) : null,
        request_type: requestType,
        title: packageCode ? `Package Request: ${packageCode}` : `${service || 'Booking Inquiry'}`,
        description: notes || null,
        status: 'pending',
        request_data: {
          name,
          phone,
          email: userEmail,
          service,
          packageCode,
          ...(formPayload && typeof formPayload === 'object' ? { form: formPayload } : {}),
        }
      })
      requestId = request.id
      console.log(`✅ Request created successfully: ID ${requestId}${userId ? ` for user ${userId}` : ' (guest user)'} - Type: ${requestType}`)
      console.log(`   Title: ${packageCode ? `Package Request: ${packageCode}` : `${service || 'Booking Inquiry'}`}`)
      console.log(`   Name: ${name}, Email: ${userEmail || 'N/A'}, Phone: ${phone}`)
    } catch (err) {
      // Log error details for debugging
      console.error('❌ Failed to create request:', err)
      console.error('   Error code:', err.code)
      console.error('   Error message:', err.message)
      console.error('   Request type attempted:', requestType)
      console.error('   User ID:', userId)
      
      // Silently fail if requests table doesn't exist - form submission should still succeed
      if (err.code === 'PGRST205' || (err.message && err.message.includes('does not exist'))) {
        console.warn('⚠️  REQUESTS TABLE DOES NOT EXIST!')
        console.warn('   Form submitted successfully, but request was NOT saved to database.')
        console.warn('   To enable request tracking, run the SQL migration from: server/MIGRATION_REQUESTS.md')
        console.warn('   After running the migration, restart the server and submit forms again.')
      } else if (err.message && err.message.includes('check constraint')) {
        console.error('⚠️  REQUEST TYPE CONSTRAINT ERROR!')
        console.error('   The request_type "' + requestType + '" is not allowed.')
        console.error('   Update the requests table CHECK constraint to include: passport, visa')
        console.error('   Run the SQL from: server/MIGRATION_REQUESTS_UPDATE_TYPES.md')
      } else {
        console.error('❌ Failed to create request:', err)
      }
    }

    res.json({ 
      success: true, 
      message: 'Thank you! We will contact you soon.',
      emailSent: emailResult.success,
      requestId
    })
  } catch (error) {
    console.error('Lead submission error:', error)
    res.status(500).json({ error: 'Failed to submit lead' })
  }
})

// Requests endpoints
app.get('/api/requests', async (req, res) => {
  try {
    const { userId, requestType, status } = req.query
    
    // Check for admin key (for admin panel)
    const adminKey = req.header('x-admin-key')
    const isAdmin = adminKey && adminKey === ADMIN_KEY
    
    // Check for token
    const token = req.header('Authorization')?.replace('Bearer ', '')
    let user = null
    if (token) {
      user = auth.verifyToken(token)
    }
    
    // If not admin and no authenticated user and no explicit userId filter, deny
    if (!isAdmin && !user && !userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    
    let requests = []
    try {
      requests = await db.all('requests')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Requests table does not exist yet. Run the migration from MIGRATION_REQUESTS.md')
        return res.json([])
      }
      throw dbError
    }
    
    // Filter by user if provided (users can only see their own)
    if (userId) {
      requests = requests.filter((r) => travelBuddy.sameId(r.user_id, userId))
    } else if (!isAdmin && user && user.role !== 'admin') {
      requests = requests.filter((r) => travelBuddy.sameId(r.user_id, user.id))
    }
    // If admin key is used or user is admin, show all requests (no filtering)
    
    // Filter by type if provided
    if (requestType) {
      requests = requests.filter(r => r.request_type === requestType)
    }
    
    // Filter by status if provided
    if (status) {
      requests = requests.filter(r => r.status === status)
    }
    
    // Sort by created date (most recent first)
    requests.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    requests = requests.map((r) => travelBuddy.enrichRequest(r))
    
    res.json(requests)
  } catch (error) {
    console.error('Get requests error:', error)
    res.status(500).json({ error: 'Failed to get requests' })
  }
})

app.get('/api/requests/:id', async (req, res) => {
  try {
    let request
    try {
      request = await db.get('requests', req.params.id)
    } catch (dbError) {
      // If table doesn't exist yet, return 404
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        return res.status(404).json({ error: 'Request not found' })
      }
      throw dbError
    }
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' })
    }
    
    const adminKey = req.header('x-admin-key')
    const isAdmin = adminKey && adminKey === ADMIN_KEY
    
    // Check for token
    const token = req.header('Authorization')?.replace('Bearer ', '')
    const user = token ? auth.verifyToken(token) : null
    
    // If not admin and no token, deny
    if (!isAdmin && !user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    
    // Non-admin users can only view their own requests
    if (!isAdmin && user && user.role !== 'admin' && !travelBuddy.sameId(request.user_id, user.id)) {
      return res.status(403).json({ error: 'Access denied' })
    }
    
    res.json(travelBuddy.enrichRequest(request))
  } catch (error) {
    console.error('Get request error:', error)
    res.status(500).json({ error: 'Failed to get request' })
  }
})

app.post('/api/requests', async (req, res) => {
  try {
    const { requestType, title, description, requestData, userId } = req.body
    
    if (!requestType || !title) {
      return res.status(400).json({ error: 'Request type and title are required' })
    }
    
    // Check for token or use userId from body
    const token = req.header('Authorization')?.replace('Bearer ', '')
    let user = null
    if (token) {
      user = auth.verifyToken(token)
    }
    
    const finalUserId = userId || (user ? user.id : null)
    if (!finalUserId) {
      return res.status(401).json({ error: 'User ID required' })
    }
    
    const request = await db.insert('requests', {
      user_id: finalUserId,
      request_type: requestType,
      title: title,
      description: description || null,
      status: 'pending',
      request_data: requestData || {},
      admin_notes: null
    })
    
    res.json(request)
  } catch (error) {
    console.error('Create request error:', error)
    res.status(500).json({ error: 'Failed to create request' })
  }
})

app.put('/api/requests/:id', requireAdmin, async (req, res) => {
  try {
    const request = await db.get('requests', req.params.id)
    if (!request) {
      return res.status(404).json({ error: 'Request not found' })
    }
    
    // Only admins can update requests (already verified by requireAdmin middleware, but double-check)
    if (!req.user || (req.user.role !== 'admin' && !req.user.isAdmin)) {
      return res.status(403).json({ error: 'Only admins can update requests' })
    }
    
    const { status, adminNotes, paymentStatus, paymentInfo } = req.body
    
    const updateData = {
      status: status || request.status,
      admin_notes: adminNotes !== undefined ? adminNotes : request.admin_notes
    }
    
    // Update payment fields if provided
    if (paymentStatus !== undefined) {
      updateData.payment_status = paymentStatus
      if (paymentStatus === 'payment_confirmed') {
        updateData.payment_confirmed_at = new Date().toISOString()
        updateData.payment_confirmed_by = req.user.id
      }
    }
    
    if (paymentInfo !== undefined) {
      updateData.payment_info = paymentInfo
    }
    
    const updated = await db.update('requests', req.params.id, updateData)

    const loggedAction = requestAction(request.status, updateData.status, updateData.payment_status)
    await logAdminActivity(db, req, {
      action: loggedAction,
      entityType: 'request',
      entityId: req.params.id,
      summary: `${loggedAction === 'approve' ? 'Approved' : loggedAction === 'reject' ? 'Rejected' : 'Updated'} request #${req.params.id} (${request.request_type || 'unknown'}) → ${updateData.status}`,
      details: {
        request_type: request.request_type,
        previous_status: request.status,
        new_status: updateData.status,
        payment_status: updateData.payment_status,
      },
    })

    // Approving a travel buddy request also confirms the trip join
    const newStatus = updateData.status
    if (
      request.request_type === 'travel_buddy' &&
      newStatus === 'completed' &&
      request.status !== 'completed'
    ) {
      const data = travelBuddy.parseRequestData(request.request_data)
      const participantId = data.participantId
      try {
        if (participantId) {
          await travelBuddy.approveParticipant(db, participantId)
        } else {
          const data = travelBuddy.parseRequestData(request.request_data)
          const allParts = await db.all('trip_participants')
          const part = allParts.find(
            (p) =>
              travelBuddy.sameId(p.trip_id, data.tripId) &&
              request.user_id &&
              travelBuddy.sameId(p.user_id, request.user_id)
          )
          if (part) {
            await travelBuddy.approveParticipant(db, part.id)
          }
        }
      } catch (approveErr) {
        console.error('Travel buddy auto-approve from request:', approveErr.message)
      }
    }

    res.json(updated)
  } catch (error) {
    console.error('Update request error:', error)
    res.status(500).json({ error: 'Failed to update request' })
  }
})

// User marks payment as received (notifies admin)
app.post('/api/requests/:id/payment-received', auth.requireAuth, async (req, res) => {
  try {
    const request = await db.get('requests', req.params.id)
    if (!request) {
      return res.status(404).json({ error: 'Request not found' })
    }
    
    // Users can only update their own requests
    if (request.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' })
    }
    
    const updated = await db.update('requests', req.params.id, {
      payment_status: 'payment_received'
    })
    
    res.json(updated)
  } catch (error) {
    console.error('Payment received error:', error)
    res.status(500).json({ error: 'Failed to update payment status' })
  }
})

// Calendar Deals endpoints
app.get('/api/calendar-deals', async (req, res) => {
  try {
    const { startDate, endDate } = req.query
    let deals = []
    try {
      deals = await db.all('calendar_deals')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Calendar deals table does not exist yet. Run the migration from MIGRATION_CALENDAR_DEALS.md')
        return res.json([])
      }
      throw dbError
    }
    
    // Filter by date range if provided (overlap on stored start/end, then per-day after expand)
    if (startDate) {
      deals = deals.filter((d) => {
        const end = travelBuddy.normalizeDateKey(d.deal_end_date) || travelBuddy.normalizeDateKey(d.deal_date)
        return end && end >= startDate
      })
    }
    if (endDate) {
      deals = deals.filter((d) => {
        const start = travelBuddy.normalizeDateKey(d.deal_date)
        return start && start <= endDate
      })
    }
    
    // Only return active deals for public endpoint
    deals = deals.filter(d => d.active)

    deals = travelBuddy.expandCalendarDealsToDays(deals)

    if (startDate) {
      deals = deals.filter((d) => d.deal_date >= startDate)
    }
    if (endDate) {
      deals = deals.filter((d) => d.deal_date <= endDate)
    }

    // Merge Travel Buddy trips onto the calendar (each day of the trip range)
    let trips = []
    try {
      trips = await db.all('travel_trips')
    } catch (tripErr) {
      console.warn('Could not load travel trips for calendar:', tripErr.message)
    }
    const tripDeals = travelBuddy.buildTripCalendarDeals(trips)
    deals = travelBuddy.mergeCalendarDeals(deals, tripDeals)

    res.json(deals)
  } catch (error) {
    console.error('Get calendar deals error:', error)
    res.status(500).json({ error: 'Failed to get calendar deals' })
  }
})

app.get('/api/calendar-deals/all', requireAdmin, async (req, res) => {
  try {
    let deals = []
    try {
      deals = await db.all('calendar_deals')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Calendar deals table does not exist yet. Run the migration from MIGRATION_CALENDAR_DEALS.md')
        return res.json([])
      }
      throw dbError
    }
    res.json(deals)
  } catch (error) {
    console.error('Get all calendar deals error:', error)
    res.status(500).json({ error: 'Failed to get calendar deals' })
  }
})

app.post('/api/calendar-deals', requireAdmin, async (req, res) => {
  try {
    const { deal_date, deal_end_date, deal_type, title, description, discount_percent, active } = req.body
    
    if (!deal_date || !deal_type) {
      return res.status(400).json({ error: 'Deal date and type are required' })
    }

    if (deal_end_date && deal_end_date < deal_date) {
      return res.status(400).json({ error: 'End date must be on or after start date' })
    }
    
    const validTypes = ['flight', 'hotel', 'package', 'visa', 'travel_buddy']
    if (!validTypes.includes(deal_type)) {
      return res.status(400).json({ error: 'Invalid deal type' })
    }
    
    // Check if deal already exists for this date
    const existingDeals = await db.all('calendar_deals')
    const existing = existingDeals.find(d => d.deal_date === deal_date)
    
    if (existing) {
      // Update existing deal
      const updated = await db.update('calendar_deals', existing.id, {
        deal_type,
        deal_end_date: deal_end_date || null,
        title: title || null,
        description: description || null,
        discount_percent: discount_percent || null,
        active: active !== undefined ? active : true
      })
      await logAdminActivity(db, req, {
        action: 'update',
        entityType: 'calendar_deal',
        entityId: existing.id,
        summary: `Updated calendar deal for ${deal_date} (${deal_type})`,
        details: { deal_date, deal_type, title },
      })
      res.json(updated)
    } else {
      // Create new deal
      const deal = await db.insert('calendar_deals', {
        deal_date,
        deal_end_date: deal_end_date || null,
        deal_type,
        title: title || null,
        description: description || null,
        discount_percent: discount_percent || null,
        active: active !== undefined ? active : true
      })
      await logAdminActivity(db, req, {
        action: 'create',
        entityType: 'calendar_deal',
        entityId: deal.id,
        summary: `Created calendar deal for ${deal_date} (${deal_type})`,
        details: { deal_date, deal_type, title },
      })
      res.json(deal)
    }
  } catch (error) {
    console.error('Create/update calendar deal error:', error)
    res.status(500).json({ error: 'Failed to save calendar deal' })
  }
})

app.delete('/api/calendar-deals/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await db.get('calendar_deals', req.params.id)
    await db.remove('calendar_deals', req.params.id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'calendar_deal',
      entityId: req.params.id,
      summary: `Deleted calendar deal for ${existing?.deal_date || req.params.id}`,
    })
    res.json({ success: true })
  } catch (error) {
    console.error('Delete calendar deal error:', error)
    res.status(500).json({ error: 'Failed to delete calendar deal' })
  }
})

// Form Drafts endpoints (save/resume forms) — authenticated, owner-only
app.get('/api/form-drafts', requireAuth, async (req, res) => {
  try {
    const { formType, status } = req.query
    const authUser = req.authUser

    let drafts = await db.all('form_drafts')
    drafts = drafts.filter((d) => canAccessDraft(d, authUser))

    if (formType) {
      drafts = drafts.filter((d) => d.form_type === formType)
    }
    if (status) {
      drafts = drafts.filter((d) => d.status === status)
    }

    drafts.sort((a, b) => new Date(b.last_saved_at) - new Date(a.last_saved_at))
    res.json(drafts)
  } catch (error) {
    console.error('Get form drafts error:', error)
    res.status(500).json({ error: 'Failed to get form drafts' })
  }
})

app.get('/api/form-drafts/:id', requireAuth, async (req, res) => {
  try {
    const draft = await db.get('form_drafts', req.params.id)
    if (!draft) {
      return res.status(404).json({ error: 'Form draft not found' })
    }
    if (!canAccessDraft(draft, req.authUser)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    res.json(draft)
  } catch (error) {
    console.error('Get form draft error:', error)
    res.status(500).json({ error: 'Failed to get form draft' })
  }
})

app.post('/api/form-drafts', requireAuth, async (req, res) => {
  try {
    const { formType, formData, progressPercent } = req.body
    const authUser = req.authUser

    if (!formType || !formData) {
      return res.status(400).json({ error: 'Form type and data are required' })
    }

    const progress = progressPercent !== undefined ? progressPercent : calculateFormProgress(formData)

    const draft = await db.insert('form_drafts', {
      user_id: authUser.id,
      form_type: formType,
      form_data: formData,
      progress_percent: progress,
      status: 'draft',
      last_saved_at: new Date().toISOString(),
    })

    res.json(draft)
  } catch (error) {
    console.error('Create form draft error:', error)
    res.status(500).json({ error: 'Failed to save form draft' })
  }
})

app.put('/api/form-drafts/:id', requireAuth, async (req, res) => {
  try {
    const { formData, progressPercent, status } = req.body
    const draft = await db.get('form_drafts', req.params.id)

    if (!draft) {
      return res.status(404).json({ error: 'Form draft not found' })
    }
    if (!canAccessDraft(draft, req.authUser)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const progress =
      progressPercent !== undefined ? progressPercent : calculateFormProgress(formData || draft.form_data)

    const updated = await db.update('form_drafts', req.params.id, {
      form_data: formData || draft.form_data,
      progress_percent: progress,
      status: status || draft.status,
      last_saved_at: new Date().toISOString(),
    })

    res.json(updated)
  } catch (error) {
    console.error('Update form draft error:', error)
    res.status(500).json({ error: 'Failed to update form draft' })
  }
})

app.delete('/api/form-drafts/:id', requireAuth, async (req, res) => {
  try {
    const draft = await db.get('form_drafts', req.params.id)
    if (!draft) {
      return res.status(404).json({ error: 'Form draft not found' })
    }
    if (!canAccessDraft(draft, req.authUser)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    await db.remove('form_drafts', req.params.id)
    res.json({ success: true })
  } catch (error) {
    console.error('Delete form draft error:', error)
    res.status(500).json({ error: 'Failed to delete form draft' })
  }
})

// Helper function to calculate form progress
function calculateFormProgress(formData) {
  if (!formData || typeof formData !== 'object') return 0
  
  const fields = Object.keys(formData)
  if (fields.length === 0) return 0
  
  const filledFields = fields.filter(key => {
    const value = formData[key]
    return value !== null && value !== undefined && value !== ''
  })
  
  return Math.round((filledFields.length / fields.length) * 100)
}

// Travel period submission endpoint (from TravelPulse)
app.post('/api/travel-periods', async (req, res) => {
  try {
    const { startDate, endDate, departureAirport, arrivalAirport, userId, tripType } = req.body
    const resolvedUserId = resolveLeadUserId(req)
    if (userId && resolvedUserId && !sameUserId(userId, resolvedUserId)) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    if (!startDate) {
      return res.status(400).json({ error: 'Start date is required' })
    }
    if ((tripType || 'return') === 'return' && !endDate) {
      return res.status(400).json({ error: 'End date is required for return trips' })
    }
    if (!departureAirport || !arrivalAirport) {
      return res.status(400).json({ error: 'Departure and arrival airports are required' })
    }

    // Send email notification (countries removed)
    const emailResult = await emailModule.sendTravelPeriodNotification({
      startDate,
      endDate: (tripType || 'return') === 'one-way' ? startDate : endDate,
      countries: [], // no countries now
      departureAirport,
      arrivalAirport
    })

    if (!emailResult.success) {
      console.error('Email failed:', emailResult.error)
      // Still return success to user, but log the error
    }

    // Create request for ALL submissions (logged-in and guest users) - fail silently if table doesn't exist
    let requestId = null
    try {
      const request = await db.insert('requests', {
        user_id: resolvedUserId ? parseInt(resolvedUserId) : null,
        request_type: 'travel_plan',
        title: `Travel Plan: ${departureAirport || 'TBD'} → ${arrivalAirport || 'TBD'}`,
        description: `Travel period: ${startDate} to ${(tripType || 'return') === 'one-way' ? startDate : endDate}`,
        status: 'pending',
        request_data: {
          startDate,
          endDate: (tripType || 'return') === 'one-way' ? startDate : endDate,
          tripType: tripType || 'return',
          departureAirport,
          arrivalAirport
        }
      })
      requestId = request.id
      console.log(`✅ Travel plan request created: ID ${requestId}${userId ? ` for user ${userId}` : ' (guest user)'}`)
    } catch (err) {
      // Silently fail if requests table doesn't exist - form submission should still succeed
      if (err.code === 'PGRST205' || (err.message && err.message.includes('does not exist'))) {
        console.warn('Requests table does not exist. Form submitted but request not tracked. Run MIGRATION_REQUESTS.md')
      } else {
        console.error('Failed to create request:', err)
      }
    }

    res.json({ 
      success: true, 
      message: 'Travel period submitted successfully! We will contact you with the best deals.',
      emailSent: emailResult.success,
      requestId
    })
  } catch (error) {
    console.error('Travel period submission error:', error)
    res.status(500).json({ error: 'Failed to submit travel period' })
  }
})

// ============================================
// CHAT API - Simplified & Clean Implementation
// ============================================

// Send a chat message (user or admin)
app.post('/api/chat/messages', async (req, res) => {
  try {
    const { sessionId, senderName, senderEmail, message, userId, isAdmin: isAdminMessage } = req.body
    
    if (!sessionId || !message) {
      return res.status(400).json({ error: 'Session ID and message are required' })
    }

    // Check if sender is admin
    const token = req.header('Authorization')?.replace('Bearer ', '')
    const adminKey = req.header('x-admin-key')
    let user = null
    if (token) {
      user = auth.verifyToken(token)
    }
    const trimmedAdminKey = adminKey ? adminKey.trim() : null
    const isAdmin = (user && user.role === 'admin') || (trimmedAdminKey && trimmedAdminKey === ADMIN_KEY)

    const chatMessage = await db.insert('chat_messages', {
      session_id: sessionId,
      sender_name: senderName || (user ? (user.name || user.email) : 'Anonymous'),
      sender_email: senderEmail || (user ? user.email : null),
      user_id: userId ? parseInt(userId) : (user ? user.id : null),
      message: message,
      is_admin: isAdminMessage || false
    })

    // Emit to all connected clients via Socket.IO
    io.emit('new_message', chatMessage)

    res.json({ success: true, message: chatMessage })
  } catch (error) {
    console.error('Error sending chat message:', error)
    res.status(500).json({ error: 'Failed to send message' })
  }
})

// Get chat messages
app.get('/api/chat/messages', async (req, res) => {
  try {
    const { sessionId } = req.query
    const token = req.header('Authorization')?.replace('Bearer ', '')
    const adminKey = req.header('x-admin-key')
    
    let user = null
    if (token) {
      user = auth.verifyToken(token)
    }
    
    const trimmedAdminKey = adminKey ? adminKey.trim() : null
    const isAdmin = (user && user.role === 'admin') || (trimmedAdminKey && trimmedAdminKey === ADMIN_KEY)
    
    let messages = []
    
    if (sessionId) {
      // Get messages for a specific session
      const allMessages = await db.all('chat_messages')
      messages = allMessages
        .filter(m => m.session_id === sessionId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    } else if (isAdmin) {
      // Admin: Get all messages (for conversation list)
      messages = await db.all('chat_messages')
      messages.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    } else {
      // Regular user without sessionId: return empty
      return res.json([])
    }

    res.json(messages)
  } catch (error) {
    console.error('Error fetching chat messages:', error)
    res.status(500).json({ error: 'Failed to get messages' })
  }
})

// Get chat sessions/conversations (admin only)
app.get('/api/chat/sessions', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '')
    const adminKey = req.header('x-admin-key')
    
    let user = null
    if (token) {
      user = auth.verifyToken(token)
    }
    
    const trimmedAdminKey = adminKey ? adminKey.trim() : null
    const isAdmin = (user && user.role === 'admin') || (trimmedAdminKey && trimmedAdminKey === ADMIN_KEY)
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    // Get all messages and group by session
    const allMessages = await db.all('chat_messages')
    const allUsers = await db.all('users')
    const usersById = new Map(allUsers.map((u) => [String(u.id), u]))

    function formatChatUserName(user) {
      if (!user) return null
      if (user.first_name || user.last_name) {
        return `${user.first_name || ''} ${user.last_name || ''}`.trim()
      }
      return user.name || user.email || null
    }

    function resolveSessionDisplayName(sessionId, userId, customerSenderName) {
      if (userId != null) {
        const fromUser = formatChatUserName(usersById.get(String(userId)))
        if (fromUser) return fromUser
      }
      const match = String(sessionId).match(/^user_(\d+)/)
      if (match) {
        const fromSession = formatChatUserName(usersById.get(match[1]))
        if (fromSession) return fromSession
      }
      if (customerSenderName && !['Admin', 'BT2 Support'].includes(customerSenderName)) {
        return customerSenderName
      }
      if (String(sessionId).startsWith('guest_')) {
        return customerSenderName || 'Guest User'
      }
      return customerSenderName || 'Guest User'
    }

    const sessionsMap = new Map()
    
    allMessages.forEach(msg => {
      const sid = msg.session_id
      if (!sessionsMap.has(sid)) {
        sessionsMap.set(sid, {
          sessionId: sid,
          lastMessage: msg,
          lastMessageTime: new Date(msg.created_at),
          unreadCount: 0,
          userId: null,
          customerSenderName: null
        })
      }
      const session = sessionsMap.get(sid)
      const msgTime = new Date(msg.created_at)
      if (msgTime > session.lastMessageTime) {
        session.lastMessage = msg
        session.lastMessageTime = msgTime
      }
      if (!msg.is_admin) {
        if (msg.user_id != null) session.userId = msg.user_id
        if (msg.sender_name && !session.customerSenderName) {
          session.customerSenderName = msg.sender_name
        }
        if (!msg.read_at) session.unreadCount++
      }
    })

    const sessions = Array.from(sessionsMap.values())
      .map((session) => ({
        ...session,
        displayName: resolveSessionDisplayName(
          session.sessionId,
          session.userId,
          session.customerSenderName
        )
      }))
      .sort((a, b) => b.lastMessageTime - a.lastMessageTime)

    res.json(sessions)
  } catch (error) {
    console.error('Error fetching chat sessions:', error)
    res.status(500).json({ error: 'Failed to get sessions' })
  }
})

app.post('/api/chat/admin-reply', requireAdmin, async (req, res) => {
  try {
    const { sessionId, message } = req.body
    
    if (!sessionId || !message) {
      return res.status(400).json({ error: 'Session ID and message are required' })
    }

    const adminMessage = await db.insert('chat_messages', {
      session_id: sessionId,
      sender_name: 'BT2 Support',
      message: message,
      is_admin: true,
      read_at: null // Admin messages start as unread
    })

    await logAdminActivity(db, req, {
      action: 'update',
      entityType: 'chat',
      entityId: sessionId,
      summary: `Sent chat reply to session ${sessionId}`,
    })

    // Emit to all connected clients (especially the user in this session)
    io.emit('new_message', adminMessage)

    res.json({ success: true, message: adminMessage })
  } catch (error) {
    console.error('Admin reply error:', error)
    res.status(500).json({ error: 'Failed to send reply' })
  }
})

// Mark messages as read
app.post('/api/chat/mark-read', async (req, res) => {
  try {
    const { sessionId } = req.body
    
    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required' })
    }

    // Get all messages for this session
    const allMessages = await db.all('chat_messages')
    const sessionMessages = allMessages.filter(m => m.session_id === sessionId && m.is_admin && !m.read_at)
    
    // Mark admin messages as read
    for (const msg of sessionMessages) {
      await db.update('chat_messages', msg.id, {
        read_at: new Date().toISOString()
      })
    }

    res.json({ success: true })
  } catch (error) {
    console.error('Mark read error:', error)
    res.status(500).json({ error: 'Failed to mark as read' })
  }
})

// Travel Buddy - Travel Trips endpoints
app.get('/api/travel-trips', async (req, res) => {
  try {
    const { status, destination, country } = req.query
    await travelBuddy.recalculateAllTripCounts(db)

    let trips = await db.all('travel_trips')
    const allParticipants = await db.all('trip_participants')
    
    // If no trips found, return empty array (not an error)
    if (!trips) {
      return res.json([])
    }

    trips = trips.map((t) => travelBuddy.enrichTrip(t, allParticipants))
    
    // Filter by status if provided
    if (status) {
      trips = trips.filter(t => t.status === status)
    }
    
    // Filter by destination if provided
    if (destination) {
      trips = trips.filter(t => 
        t.destination && t.destination.toLowerCase().includes(destination.toLowerCase())
      )
    }
    
    // Filter by country if provided
    if (country) {
      trips = trips.filter(t => 
        t.country && t.country.toLowerCase().includes(country.toLowerCase())
      )
    }
    
    // Sort by start_date (upcoming first)
    trips.sort((a, b) => {
      if (!a.start_date || !b.start_date) return 0
      return new Date(a.start_date) - new Date(b.start_date)
    })
    
    res.json(trips)
  } catch (error) {
    console.error('Get travel trips error:', error)
    // If table doesn't exist, return empty array instead of error
    if (error.message && error.message.includes('relation') && error.message.includes('does not exist')) {
      console.warn('travel_trips table does not exist. Please run the schema.sql migration.')
      return res.json([])
    }
    res.status(500).json({ error: 'Failed to get travel trips: ' + error.message })
  }
})

app.get('/api/travel-trips/:id', async (req, res) => {
  try {
    const trip = await db.get('travel_trips', req.params.id)
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' })
    }
    
    // Get participants for this trip
    const allParticipants = await db.all('trip_participants')
    const participants = allParticipants.filter((p) =>
      travelBuddy.sameId(p.trip_id, req.params.id)
    )
    const enriched = travelBuddy.enrichTrip(trip, allParticipants)
    
    res.json({ ...enriched, participants })
  } catch (error) {
    console.error('Get travel trip error:', error)
    res.status(500).json({ error: 'Failed to get travel trip' })
  }
})

app.post('/api/travel-trips', requireAdmin, async (req, res) => {
  try {
    const {
      title,
      description,
      destination,
      country,
      start_date,
      end_date,
      max_participants,
      price_per_person,
      image_url,
      images,
      itinerary,
      included,
      requirements
    } = req.body
    
    if (!title || !destination || !country || !start_date || !end_date) {
      return res.status(400).json({ error: 'Missing required fields' })
    }
    
    // Handle images array (similar to packages)
    let imageArray = []
    if (Array.isArray(images) && images.length > 0) {
      imageArray = images
    } else if (image_url) {
      // Legacy single image support
      imageArray = [image_url]
    }
    
    // Validate: require at least 1 image
    if (imageArray.length < 1) {
      return res.status(400).json({ error: 'At least 1 image is required' })
    }
    
    const trip = await db.insert('travel_trips', {
      title,
      description,
      destination,
      country,
      start_date,
      end_date,
      max_participants: max_participants || 10,
      price_per_person,
      images: imageArray, // Store as JSONB array
      image_url: imageArray[0] || null, // Legacy field - set to first image
      itinerary: itinerary || [],
      included: included || [],
      requirements,
      status: 'open',
      current_participants: 0
    })

    await logAdminActivity(db, req, {
      action: 'create',
      entityType: 'travel_trip',
      entityId: trip.id,
      summary: `Created travel buddy trip "${title}"`,
      details: { destination, country, start_date, end_date },
    })
    
    res.json(trip)
  } catch (error) {
    console.error('Create travel trip error:', error)
    res.status(500).json({ error: 'Failed to create travel trip' })
  }
})

app.put('/api/travel-trips/:id', requireAdmin, async (req, res) => {
  try {
    const trip = await db.get('travel_trips', req.params.id)
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' })
    }

    const {
      title,
      description,
      destination,
      country,
      start_date,
      end_date,
      max_participants,
      price_per_person,
      image_url,
      images,
      itinerary,
      included,
      requirements
    } = req.body

    if (!title || !destination || !country || !start_date || !end_date) {
      return res.status(400).json({ error: 'Missing required fields (title, destination, country, start/end dates)' })
    }

    let imageArray = []
    if (Array.isArray(images) && images.length > 0) {
      imageArray = images.filter(Boolean)
    } else if (image_url) {
      imageArray = [image_url]
    } else if (Array.isArray(trip.images) && trip.images.length > 0) {
      imageArray = trip.images
    } else if (trip.image_url) {
      imageArray = [trip.image_url]
    }

    if (imageArray.length < 1) {
      return res.status(400).json({ error: 'At least 1 image is required' })
    }

    const updatedTrip = await db.update('travel_trips', req.params.id, {
      title,
      description,
      destination,
      country,
      start_date,
      end_date,
      max_participants: max_participants || 10,
      price_per_person,
      images: imageArray,
      image_url: imageArray[0] || null,
      itinerary: itinerary || [],
      included: included || [],
      requirements
    })
    await logAdminActivity(db, req, {
      action: 'update',
      entityType: 'travel_trip',
      entityId: req.params.id,
      summary: `Updated travel buddy trip "${title}"`,
    })
    res.json(updatedTrip)
  } catch (error) {
    console.error('Update travel trip error:', error)
    res.status(500).json({ error: 'Failed to update travel trip' })
  }
})

app.delete('/api/travel-trips/:id', requireAdmin, async (req, res) => {
  try {
    const trip = await db.get('travel_trips', req.params.id)
    await db.remove('travel_trips', req.params.id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'travel_trip',
      entityId: req.params.id,
      summary: `Deleted travel buddy trip "${trip?.title || req.params.id}"`,
    })
    res.json({ success: true })
  } catch (error) {
    console.error('Delete travel trip error:', error)
    res.status(500).json({ error: 'Failed to delete travel trip' })
  }
})

// Join a travel trip
app.post('/api/travel-trips/:id/join', async (req, res) => {
  try {
    const trip = await db.get('travel_trips', req.params.id)
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' })
    }
    
    if (trip.status !== 'open') {
      return res.status(400).json({ error: 'Trip is not open for registration' })
    }
    
    const allParticipantsForCount = await db.all('trip_participants')
    const confirmedCount = travelBuddy.countParticipantsForTrip(
      allParticipantsForCount,
      req.params.id,
      'confirmed'
    )
    if (confirmedCount >= trip.max_participants) {
      return res.status(400).json({ error: 'Trip is full' })
    }
    
    const { userId, guestName, guestEmail, guestPhone, notes } = req.body
    
    // Check if user already joined
    const allParticipants = await db.all('trip_participants')
    const existingParticipant = allParticipants.find((p) => {
      if (!travelBuddy.sameId(p.trip_id, req.params.id)) return false

      if (userId && p.user_id && travelBuddy.sameId(p.user_id, userId)) {
        return true
      }

      if (guestEmail && p.guest_email) {
        return p.guest_email.toLowerCase() === guestEmail.toLowerCase()
      }

      return false
    })
    
    if (existingParticipant) {
      if (travelBuddy.participantStatus(existingParticipant) === 'pending') {
        return res.status(400).json({ error: 'Your join request is pending admin approval' })
      }
      return res.status(400).json({ error: 'You have already joined this trip' })
    }
    
    // Create participant record
    const participant = await db.insert('trip_participants', {
      trip_id: req.params.id,
      user_id: userId || null,
      guest_name: guestName || null,
      guest_email: guestEmail || null,
      guest_phone: guestPhone || null,
      status: 'pending',
      notes: notes || null
    })
    
    // Spots are reserved only after admin confirms (not on pending join)
    
    // Send email notification for travel buddy join
    let emailResult = { success: false, error: 'Email not configured' }
    try {
      emailResult = await emailModule.sendTravelBuddyNotification({
        tripTitle: trip.title,
        destination: trip.destination,
        country: trip.country,
        startDate: trip.start_date,
        endDate: trip.end_date,
        guestName: guestName || 'Guest',
        guestEmail: guestEmail || 'N/A',
        guestPhone: guestPhone || 'N/A',
        notes: notes || null
      })
    } catch (emailError) {
      console.error('Email notification error:', emailError)
    }

    // Create request for ALL travel buddy joins (logged-in and guest users) - fail silently if table doesn't exist
    let requestId = null
    try {
      const request = await db.insert('requests', {
        user_id: userId ? parseInt(userId) : null,
        request_type: 'travel_buddy',
        title: `Travel Buddy Request: ${trip.title}`,
        description: `Request to join trip to ${trip.destination}, ${trip.country}`,
        status: 'pending',
        request_data: {
          tripId: req.params.id,
          participantId: participant.id,
          tripTitle: trip.title,
          destination: trip.destination,
          country: trip.country,
          startDate: trip.start_date,
          endDate: trip.end_date,
          guestName,
          guestEmail,
          guestPhone,
          notes
        }
      })
      requestId = request.id
      console.log(`✅ Travel buddy request created: ID ${requestId}${userId ? ` for user ${userId}` : ' (guest user)'}`)
    } catch (err) {
      // Silently fail if requests table doesn't exist - trip join should still succeed
      if (err.code === 'PGRST205' || (err.message && err.message.includes('does not exist'))) {
        console.warn('Requests table does not exist. Trip joined but request not tracked. Run MIGRATION_REQUESTS.md')
      } else {
        console.error('Failed to create request:', err)
      }
    }
    
    res.json({
      success: true,
      participant,
      requestId,
      message: 'Join request submitted. An admin will review and approve your spot.',
    })
  } catch (error) {
    console.error('Join trip error:', error)
    res.status(500).json({ error: 'Failed to join trip' })
  }
})

// Admin: approve / reject travel buddy join requests
app.post('/api/travel-trips/participants/:participantId/approve', requireAdmin, async (req, res) => {
  try {
    const result = await travelBuddy.approveParticipant(db, req.params.participantId)
    await logAdminActivity(db, req, {
      action: 'approve',
      entityType: 'trip_participant',
      entityId: req.params.participantId,
      summary: `Approved travel buddy join request #${req.params.participantId}`,
      details: { trip_id: result?.participant?.trip_id },
    })
    res.json({ success: true, ...result })
  } catch (error) {
    const status = error.status || 500
    if (status >= 500) console.error('Approve participant error:', error)
    res.status(status).json({ error: error.message || 'Failed to approve participant' })
  }
})

app.post('/api/travel-trips/participants/:participantId/reject', requireAdmin, async (req, res) => {
  try {
    const participant = await travelBuddy.rejectParticipant(db, req.params.participantId)
    await logAdminActivity(db, req, {
      action: 'reject',
      entityType: 'trip_participant',
      entityId: req.params.participantId,
      summary: `Rejected travel buddy join request #${req.params.participantId}`,
      details: { trip_id: participant?.trip_id },
    })
    res.json({ success: true, participant })
  } catch (error) {
    const status = error.status || 500
    if (status >= 500) console.error('Reject participant error:', error)
    res.status(status).json({ error: error.message || 'Failed to reject participant' })
  }
})

// Leave a travel trip
app.post('/api/travel-trips/:id/leave', async (req, res) => {
  try {
    const { userId, guestEmail } = req.body
    const trip = await db.get('travel_trips', req.params.id)
    
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' })
    }
    
    // Find and remove participant
    const allParticipants = await db.all('trip_participants')
    const participant = allParticipants.find(
      (p) =>
        travelBuddy.sameId(p.trip_id, req.params.id) &&
        ((userId && travelBuddy.sameId(p.user_id, userId)) ||
          (guestEmail && p.guest_email === guestEmail))
    )
    
    if (!participant) {
      return res.status(404).json({ error: 'You are not registered for this trip' })
    }
    
    await db.remove('trip_participants', participant.id)
    await travelBuddy.recalculateTripParticipants(db, req.params.id)
    
    res.json({ success: true })
  } catch (error) {
    console.error('Leave trip error:', error)
    res.status(500).json({ error: 'Failed to leave trip' })
  }
})

// Get user's trips
app.get('/api/travel-trips/user/:userId', async (req, res) => {
  try {
    const allParticipants = await db.all('trip_participants')
    const userParticipants = allParticipants.filter((p) =>
      travelBuddy.sameId(p.user_id, req.params.userId)
    )
    
    const allTrips = await db.all('travel_trips')
    const userTrips = allTrips.filter((trip) =>
      userParticipants.some((p) => travelBuddy.sameId(p.trip_id, trip.id))
    )
    
    res.json(userTrips)
  } catch (error) {
    console.error('Get user trips error:', error)
    res.status(500).json({ error: 'Failed to get user trips' })
  }
})

// Testimonials endpoints
app.get('/api/testimonials', async (req, res) => {
  try {
    let testimonials = []
    try {
      testimonials = await db.all('testimonials')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Testimonials table does not exist yet. Run the migration from MIGRATION_TESTIMONIALS.md')
        return res.json([])
      }
      throw dbError
    }
    
    // Only return approved testimonials for public view
    testimonials = testimonials.filter(t => t.status === 'approved')
    
    // Sort by created date (most recent first)
    testimonials.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    
    res.json(testimonials)
  } catch (error) {
    console.error('Get testimonials error:', error)
    res.status(500).json({ error: 'Failed to get testimonials' })
  }
})

app.post('/api/testimonials', async (req, res) => {
  try {
    const { name, email, location, text, rating, userId } = req.body
    
    if (!name || !text) {
      return res.status(400).json({ error: 'Name and testimonial text are required' })
    }
    
    if (text.length < 20) {
      return res.status(400).json({ error: 'Testimonial text must be at least 20 characters' })
    }
    
    const testimonial = await db.insert('testimonials', {
      user_id: userId || null,
      name: name.trim(),
      email: email?.trim() || null,
      location: location?.trim() || null,
      text: text.trim(),
      rating: rating || 5,
      status: 'pending' // Requires admin approval
    })
    
    res.json({ success: true, testimonial })
  } catch (error) {
    console.error('Create testimonial error:', error)
    // Gracefully handle missing table
    if (error.code === 'PGRST205' || (error.message && error.message.includes('does not exist'))) {
      console.warn('Testimonials table does not exist. Run the migration from MIGRATION_TESTIMONIALS.md')
      return res.status(500).json({ error: 'Testimonials feature not available. Please contact support.' })
    }
    res.status(500).json({ error: 'Failed to create testimonial' })
  }
})

// Admin endpoints for testimonials
app.get('/api/testimonials/all', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query
    let testimonials = []
    try {
      testimonials = await db.all('testimonials')
    } catch (dbError) {
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        return res.json([])
      }
      throw dbError
    }
    
    // Filter by status if provided
    if (status) {
      testimonials = testimonials.filter(t => t.status === status)
    }
    
    // Sort by created date (most recent first)
    testimonials.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    
    res.json(testimonials)
  } catch (error) {
    console.error('Get all testimonials error:', error)
    res.status(500).json({ error: 'Failed to get testimonials' })
  }
})

app.put('/api/testimonials/:id', requireAdmin, async (req, res) => {
  try {
    const { status, adminNotes } = req.body
    
    const testimonial = await db.get('testimonials', req.params.id)
    if (!testimonial) {
      return res.status(404).json({ error: 'Testimonial not found' })
    }
    
    const updated = await db.update('testimonials', req.params.id, {
      status: status || testimonial.status,
      admin_notes: adminNotes !== undefined ? adminNotes : testimonial.admin_notes
    })

    const nextStatus = status || testimonial.status
    const loggedAction = testimonialAction(testimonial.status, nextStatus)
    await logAdminActivity(db, req, {
      action: loggedAction,
      entityType: 'testimonial',
      entityId: req.params.id,
      summary: `${loggedAction === 'approve' ? 'Approved' : loggedAction === 'reject' ? 'Rejected' : 'Updated'} testimonial #${req.params.id} → ${nextStatus}`,
      details: { previous_status: testimonial.status, new_status: nextStatus },
    })
    
    res.json(updated)
  } catch (error) {
    console.error('Update testimonial error:', error)
    res.status(500).json({ error: 'Failed to update testimonial' })
  }
})

app.delete('/api/testimonials/:id', requireAdmin, async (req, res) => {
  try {
    await db.remove('testimonials', req.params.id)
    await logAdminActivity(db, req, {
      action: 'delete',
      entityType: 'testimonial',
      entityId: req.params.id,
      summary: `Deleted testimonial #${req.params.id}`,
    })
    res.json({ success: true })
  } catch (error) {
    console.error('Delete testimonial error:', error)
    res.status(500).json({ error: 'Failed to delete testimonial' })
  }
})

// Bank Details endpoints (for BT2 company bank account information)
app.get('/api/bank-details', async (req, res) => {
  try {
    // Bank details are public - no authentication required
    let bankDetails = []
    try {
      bankDetails = await db.all('bank_details')
    } catch (dbError) {
      // If table doesn't exist yet, return empty array
      if (dbError.code === 'PGRST205' || (dbError.message && dbError.message.includes('does not exist'))) {
        console.warn('Bank details table does not exist yet. Run the migration from MIGRATION_BANK_DETAILS.md')
        return res.json([])
      }
      throw dbError
    }
    
    // Only return active bank details
    const activeDetails = bankDetails.filter(b => b.active)
    
    res.json(activeDetails)
  } catch (error) {
    console.error('Get bank details error:', error)
    res.status(500).json({ error: 'Failed to get bank details' })
  }
})

// Admin endpoint to update bank details
app.put('/api/bank-details/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const {
      bank_name,
      account_name,
      account_number,
      routing_number,
      swift_code,
      branch_name,
      branch_address,
      currency,
      instructions,
      active
    } = req.body
    
    const bankDetail = await db.get('bank_details', id)
    if (!bankDetail) {
      return res.status(404).json({ error: 'Bank detail not found' })
    }
    
    const updated = await db.update('bank_details', id, {
      bank_name: bank_name || bankDetail.bank_name,
      account_name: account_name || bankDetail.account_name,
      account_number: account_number || bankDetail.account_number,
      routing_number: routing_number !== undefined ? routing_number : bankDetail.routing_number,
      swift_code: swift_code !== undefined ? swift_code : bankDetail.swift_code,
      branch_name: branch_name !== undefined ? branch_name : bankDetail.branch_name,
      branch_address: branch_address !== undefined ? branch_address : bankDetail.branch_address,
      currency: currency || bankDetail.currency,
      instructions: instructions !== undefined ? instructions : bankDetail.instructions,
      active: active !== undefined ? active : bankDetail.active
    })
    
    res.json(updated)
  } catch (error) {
    console.error('Update bank detail error:', error)
    res.status(500).json({ error: 'Failed to update bank detail' })
  }
})

// Admin endpoint to create bank details
app.post('/api/bank-details', requireAdmin, async (req, res) => {
  try {
    const {
      bank_name,
      account_name,
      account_number,
      routing_number,
      swift_code,
      branch_name,
      branch_address,
      currency,
      instructions,
      active
    } = req.body
    
    if (!bank_name || !account_name || !account_number) {
      return res.status(400).json({ error: 'Bank name, account name, and account number are required' })
    }
    
    const bankDetail = await db.insert('bank_details', {
      bank_name,
      account_name,
      account_number,
      routing_number: routing_number || null,
      swift_code: swift_code || null,
      branch_name: branch_name || null,
      branch_address: branch_address || null,
      currency: currency || 'USD',
      instructions: instructions || null,
      active: active !== undefined ? active : true
    })
    
    res.json(bankDetail)
  } catch (error) {
    console.error('Create bank detail error:', error)
    res.status(500).json({ error: 'Failed to create bank detail' })
  }
})

// Legacy admin URLs → React admin (frontend)
const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')
const FRONTEND_DIST = path.join(__dirname, '..', 'frontend', 'dist')
const FRONTEND_INDEX = path.join(FRONTEND_DIST, 'index.html')
const canServeFrontend = fs.existsSync(FRONTEND_INDEX)

function isBrowserNavigation(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  if (req.path.startsWith('/api')) return false
  const accept = req.headers.accept || ''
  if (accept.includes('application/json') && !accept.includes('text/html')) return false
  return true
}

function redirectToDevFrontend(res, reqPath = '/') {
  const suffix = reqPath && reqPath !== '/' ? reqPath : ''
  res.redirect(302, `${FRONTEND_URL}${suffix}`)
}

app.get(['/admin.html', '/admin.css'], (req, res) => {
  if (canServeFrontend) {
    return res.redirect(302, '/admin')
  }
  res.redirect(302, `${FRONTEND_URL}/admin`)
})

if (canServeFrontend) {
  // Production / local build: serve React app so refresh works on / and /admin
  app.use(express.static(FRONTEND_DIST))
  app.get('*', (req, res, next) => {
    if (!isBrowserNavigation(req)) return next()
    res.sendFile(FRONTEND_INDEX)
  })
} else {
  // Dev: no dist yet — send browsers to the Vite dev server
  app.get('/', (req, res) => {
    if (!isBrowserNavigation(req)) {
      return res.status(404).json({ error: 'Route not found', path: req.path })
    }
    redirectToDevFrontend(res)
  })
}

// 404 handler - must be after all routes
app.use((req, res) => {
  const isApiRoute = req.path.startsWith('/api')
  const acceptsJson = req.headers.accept && req.headers.accept.includes('application/json')
  const isJsonRequest = req.headers['content-type'] && req.headers['content-type'].includes('application/json')

  if (isApiRoute || acceptsJson || isJsonRequest) {
    return res.status(404).json({ error: 'Route not found', path: req.path })
  }

  if (canServeFrontend && isBrowserNavigation(req)) {
    return res.sendFile(FRONTEND_INDEX)
  }

  if (isBrowserNavigation(req)) {
    return redirectToDevFrontend(res, req.path)
  }

  res.status(404).json({ error: 'Route not found', path: req.path })
})

server.listen(PORT, () => {
  const dbDriver = (process.env.DATABASE_DRIVER || 'postgres').toLowerCase()
  console.log(`BT2 backend listening on http://localhost:${PORT}`)
  console.log(`Database driver: ${dbDriver}`)
  if (dbDriver === 'json') {
    console.log('Using local data.json (set DATABASE_DRIVER=postgres + DATABASE_URL for Neon)')
  } else {
    console.log('Using Postgres (Neon) — object storage: Cloudflare R2')
  }
  console.log(`Socket.IO server ready for live chat`)
  console.log(`✅ Testimonials endpoints available at /api/testimonials`)
  if (canServeFrontend) {
    console.log(`Serving frontend from ${FRONTEND_DIST}`)
  } else {
    console.log(`Frontend dist not found — browser requests redirect to ${FRONTEND_URL}`)
    console.log(`  Run "npm run build" in frontend/ (or root) to serve the site from this port.`)
  }
})
