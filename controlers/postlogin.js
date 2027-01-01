


//V3













const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')

const User = require('../models/userschema')


const FILE = path.join(__dirname, '..', 'user.json')
// random secret: everyone is logged out when the server restarts
const chabi = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex')
const HOSTELS = path.join(__dirname, '..', 'hostel.json')
const ROLES = ['superadmin', 'rector', 'student'] // hostels are stored separately

const readUsers = () => JSON.parse(fs.readFileSync(FILE, 'utf-8'))
const readHostels = () => JSON.parse(fs.readFileSync(HOSTELS, 'utf-8'))
const hasSuperadmin = () => readUsers().some(u => u.role === 'superadmin')

// returns an error message, or null when the user is saved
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

function setToken(res, email, role) {
    const token = jwt.sign({ email, role }, chabi, { expiresIn: '1h' })
    res.cookie('jwttoken', token, { maxAge: 3600000, httpOnly: true, sameSite: 'lax' })
    res.redirect('/' + role)
}

function getRegister(req, res) {
    res.render('register', { error: null })
}

async function postRegister(req, res) {
    const error = await addUser({ ...req.body, role: 'superadmin' })
    if (error) return res.render('register', { error })
    setToken(res, req.body.email.trim().toLowerCase(), 'superadmin')
}


async function postLogin(req, res) {
    const { email = '', password = '', role } = req.body
    const mail = String(email).trim().toLowerCase()

    // hostels come from hostel.json, superadmin and rector from user.json
    let user
    if (role === 'hostel') {
        const h = readHostels().find(h => h.hostel_email === mail)
        user = h
            ? { email: h.hostel_email, pass: h.hostel_password, role }
            : readUsers().find(u => u.email === mail && u.role === role)
    } else {
        user = readUsers().find(u => u.email === mail && u.role === role)
    }

    const ok = user && await bcrypt.compare(String(password), user.pass)
    if (!ok) return res.render('login', { error: 'Wrong email, password or role' })
    setToken(res, user.email, user.role)
}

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

// returns an error message, or null when the hostel is saved
async function addHostel({ username, email, password }) {
    if (![username, email, password].every(v => typeof v === 'string' && v.trim())) {
        return 'Please provide hostel name, email and password'
    }
    const mail = email.trim().toLowerCase()
    const hashed = await bcrypt.hash(password, 10)
    const hostels = readHostels()
    if (hostels.some(h => h.hostel_email === mail)) return 'A hostel with this email already exists'
    hostels.push({
        hostel_id: crypto.randomUUID(),
        hostel_name: username.trim(),
        hostel_email: mail,
        hostel_password: hashed,
        rector: '' // filled when the hostel appoints a rector
    })
    fs.writeFileSync(HOSTELS, JSON.stringify(hostels, null, 2))
    return null
}

// superadmin appoints hostel
async function appointHostel(req, res) {
    const error = await addHostel(req.body)
    res.render('superadmin', { message: error || 'Hostel appointed' })
}

// hostel appoints rector (one rector per hostel)
async function appointRector(req, res) {
    const hostel = req.user.email
    if (readUsers().some(u => u.role === 'rector' && u.appointedBy === hostel)) {
        return res.render('hostel', { message: 'This hostel already has a rector' })
    }
    const error = await addUser({ ...req.body, role: 'rector' }, hostel)
    if (!error) {
        const hostels = readHostels()
        const h = hostels.find(h => h.hostel_email === hostel)
        if (h) {
            h.rector = req.body.email.trim().toLowerCase()
            fs.writeFileSync(HOSTELS, JSON.stringify(hostels, null, 2))
        }
    }
    res.render('hostel', { message: error || 'Rector appointed' })
}

// rector appoints student
async function appointStudent(req, res) {
    const error = await addUser({ ...req.body, role: 'student' }, req.user.email)
    res.render('rector', { message: error || 'Student appointed' })
}

module.exports = { getRegister, postRegister, postLogin, allow, appointHostel, appointRector, appointStudent }
