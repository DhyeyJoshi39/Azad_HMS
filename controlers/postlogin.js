// const fs=require("fs")
// const jwt = require('jsonwebtoken');
// const bcrypt = require('bcryptjs')

// const chabi = "helloooo"

// const users = fs.readFileSync("user.json","utf-8");

// function postlogin (req, res){

//     let userarr = JSON.parse(
//         fs.readFileSync("user.json", "utf-8")
//     );
//     let existingUser = userarr.find(
//         usr => usr.email == req.body.useremail
//     );
//     if (existingUser != undefined) {
//         let kyapasswordsahihai = bcrypt.compareSync(req.body.userpass,existingUser.pass)
//         // if(existingUser.pass == req.body.userpass)
//         if (kyapasswordsahihai) {

//             let token =  jwt.sign({'useremail':existingUser.email},chabi,{expiresIn:"1h"})
//             console.log(token)

//             res.cookie("jwttoken", token, {
//                 maxAge: 3600000,
//                 httpOnly: true
//             });
//             console.log("done")
//             res.redirect('/admin');

//         } else {

//             res.send("Wrong password");

//         }

//     } else {

//         res.send("Please register first");

//     }
// }

// module.exports = postlogin;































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
const ROLES = ['superadmin', 'rector'] // hostels are stored separately

const readUsers = () => JSON.parse(fs.readFileSync(FILE, 'utf-8'))
const readHostels = () => JSON.parse(fs.readFileSync(HOSTELS, 'utf-8'))
const hasSuperadmin = () => readUsers().some(u => u.role === 'superadmin')

// returns an error message, or null when the user is saved
async function addUser({ username, email, role, password, number }) {
    if (![username, email, role, password, number].every(v => typeof v === 'string' && v.trim())) {
        return 'Please provide all user details'
    }
    if (!ROLES.includes(role)) return 'Invalid role'
    const mail = email.trim().toLowerCase()
    const users = readUsers()
    if (users.some(u => u.email === mail)) return 'A user with this email already exists'
    const hashed = await bcrypt.hash(password, 10)
    const newUser = {
        username: username.trim(),
        email: mail,
        role,
        pass: hashed,
        number: number.trim() }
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
    if (hasSuperadmin()) return res.redirect('/login')
    res.render('register', { error: null })
}

async function postRegister(req, res) {
    if (hasSuperadmin()) return res.status(403).send('Registration is closed')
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
        if (jwt.verify(req.cookies.jwttoken, chabi).role === role) return next()
    } catch {}
    res.redirect('/login')
}

// returns an error message, or null when the hostel is saved
async function addHostel({ username, email, password, rector }) {
    if (![username, email, password, rector].every(v => typeof v === 'string' && v.trim())) {
        return 'Please provide hostel name, email, password and rector'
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
        rector: rector.trim()
    })
    fs.writeFileSync(HOSTELS, JSON.stringify(hostels, null, 2))
    return null
}

const showDashboard = (res, message) => res.render('superadmin', { message })

function getDashboard(req, res) {
    showDashboard(res, null)
}

async function createUser(req, res) {
    const hostel = req.body.role === 'hostel'
    const error = hostel ? await addHostel(req.body) : await addUser(req.body)
    showDashboard(res, error || (hostel ? 'Hostel created' : 'User created'))
}

module.exports = { getRegister, postRegister, postLogin, allow, getDashboard, createUser }