


//V3













const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')

const User = require('../models/userschema')
const Hostel = require('../models/hostel')


const FILE = path.join(__dirname, '..', 'user.json')
// random secret: everyone is logged out when the server restarts
const chabi = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex')
const ROLES = ['superadmin', 'rector', 'student'] // hostels are stored separately

// Reads registered superadmin, rector, and student accounts from the JSON file.
const readUsers = () => JSON.parse(fs.readFileSync(FILE, 'utf-8'))

// Retrieves hostel details for the superadmin dashboard without exposing passwords.
const listHostels = () => Hostel.find({}, {
    _id: 0,
    hostel_id: 1,
    hostel_name: 1,
    hostel_email: 1,
    rector: 1
}).lean()

// Checks whether the local user list already contains a superadmin.
const hasSuperadmin = () => readUsers().some(u => u.role === 'superadmin')

// Validates and saves a user to MongoDB and user.json; returns an error message or null.
async function addUser({ username, email, role, password, number }, appointedBy) {
    if (![username, email, role, password, number].every(v => typeof v === 'string' && v.trim())) {
        return 'Please provide all user details'
    }
    if (!ROLES.includes(role)) return 'Invalid role'
    if (!/^\d+$/.test(number.trim())) return 'Number must contain digits only'
    const mail = email.trim().toLowerCase()
    const users = readUsers()
    if (users.some(u => u.email === mail)) return 'A user with this email already exists'
    const hashed = await bcrypt.hash(password, 10)
    const newUser = {
        username: username.trim(),
        email: mail,
        role,
        pass: hashed,
        number: number.trim(),
        appointedBy }
    await new User(newUser).save()
    users.push(newUser)
    fs.writeFileSync(FILE, JSON.stringify(users, null, 2))
    return null
}

// Creates a login token, stores it in a cookie, and redirects to the user's dashboard.
function setToken(res, email, role) {
    const token = jwt.sign({ email, role }, chabi, { expiresIn: '1h' })
    res.cookie('jwttoken', token, { maxAge: 3600000, httpOnly: true, sameSite: 'lax' })
    res.redirect('/' + role)
}

// Displays the superadmin registration form.
function getRegister(req, res) {
    res.render('register', { error: null })
}

// Renders the superadmin dashboard with the current MongoDB hostel list.
async function getSuperadmin(req, res) {
    res.render('superadmin', { message: null, hostels: await listHostels() })
}

// Registers a superadmin account and logs it in after successful registration.
async function postRegister(req, res) {
    const error = await addUser({ ...req.body, role: 'superadmin' })
    if (error) return res.render('register', { error })
    setToken(res, req.body.email.trim().toLowerCase(), 'superadmin')
}

// Authenticates a hostel from MongoDB or another role from user.json, then logs in.
async function postLogin(req, res) {
    const { email = '', password = '', role } = req.body
    const mail = String(email).trim().toLowerCase()

    let user
    if (role === 'hostel') {
        const h = await Hostel.findOne({ hostel_email: mail }).lean()
        user = h
            ? { email: h.hostel_email, pass: h.hostel_password, role }
            : undefined
    } else {
        user = readUsers().find(u => u.email === mail && u.role === role)
    }

    const ok = user && await bcrypt.compare(String(password), user.pass)
    if (!ok) return res.render('login', { error: 'Wrong email, password or role' })
    setToken(res, user.email, user.role)
}

// Creates middleware that permits only authenticated users with the specified role.
const allow = role => (req, res, next) => {
    try {
        const user = jwt.verify(req.cookies.jwttoken, chabi)
        if (user.role === role) {
            req.user = user // who is logged in
            return next()
        }
    } catch {}
    res.redirect('/login')
}

// Validates and saves a hostel in MongoDB; returns an error message or null.
async function addHostel({ username, email, password }) {
    if (![username, email, password].every(v => typeof v === 'string' && v.trim())) {
        return 'Please provide hostel name, email and password'
    }
    const mail = email.trim().toLowerCase()
    const hashed = await bcrypt.hash(password, 10)
    try {
        await Hostel.create({
            hostel_id: crypto.randomUUID(),
            hostel_name: username.trim(),
            hostel_email: mail,
            hostel_password: hashed,
            rector: ''
        })
    } catch (error) {
        if (error && error.code === 11000) return 'A hostel with this email already exists'
        throw error
    }
    return null
}

// Handles superadmin hostel appointments and refreshes the dashboard list.
async function appointHostel(req, res) {
    const error = await addHostel(req.body)
    res.render('superadmin', {
        message: error || 'Hostel appointed',
        hostels: await listHostels()
    })
}

// Appoints a rector to the selected hostel and updates that hostel's rector field.
async function appointRectorToHostel(req, res) {
    const hostel = await Hostel.findOne({ hostel_id: req.body.hostelId })
    if (!hostel) {
        return res.render('superadmin', {
            message: 'Please select a valid hostel',
            hostels: await listHostels()
        })
    }

    const alreadyHasRector = hostel.rector ||
        readUsers().some(user => user.role === 'rector' && user.appointedBy === hostel.hostel_email)
    if (alreadyHasRector) {
        return res.render('superadmin', {
            message: 'This hostel already has a rector',
            hostels: await listHostels()
        })
    }

    const error = await addUser({ ...req.body, role: 'rector' }, hostel.hostel_email)
    if (!error) {
        hostel.rector = req.body.email.trim().toLowerCase()
        await hostel.save()
    }

    res.render('superadmin', {
        message: error || 'Rector appointed',
        hostels: await listHostels()
    })
}

// Lets a hostel appoint its sole rector and records the assignment.
async function appointRector(req, res) {
    const hostel = req.user.email
    const hostelRecord = await Hostel.findOne({ hostel_email: hostel })
    if (!hostelRecord) {
        return res.render('hostel', { message: 'Hostel account not found' })
    }
    if (readUsers().some(u => u.role === 'rector' && u.appointedBy === hostel)) {
        return res.render('hostel', { message: 'This hostel already has a rector' })
    }
    const error = await addUser({ ...req.body, role: 'rector' }, hostel)
    if (!error) {
        hostelRecord.rector = req.body.email.trim().toLowerCase()
        await hostelRecord.save()
    }
    res.render('hostel', { message: error || 'Rector appointed' })
}

// Lets a rector appoint a student under their account.
async function appointStudent(req, res) {
    const error = await addUser({ ...req.body, role: 'student' }, req.user.email)
    res.render('rector', { message: error || 'Student appointed' })
}

module.exports = {
    getRegister,
    getSuperadmin,
    postRegister,
    postLogin,
    allow,
    appointHostel,
    appointRectorToHostel,
    appointRector,
    appointStudent
}
