// const express=require('express')
// const jwt=require('jsonwebtoken')
// const bcrypt=require('bcryptjs')
// const cookieParser=require('cookie-parser')
// const fs = require('fs')


// const postlogin = require('./controlers/postlogin.js');
// const server=express()

// const port =5000;
// server.get('/',(req,res)=>{
//     res.send('server is running on ')
// })

// server.use(express.json());

// server.use(express.urlencoded({ extended: true }));

// server.use(cookieParser());

// server.set('view engine','ejs')



// server.use((req,res,next)=>{
//     console.log("middleware bann gaya")
//     next();
// })
// server.use('/home',(req,res,next)=>{
//     console.log("middleware bann gaya function specific")
//     next();
// })



// server.get('/home',(req,res)=>{
//     res.render('home')
// })

// // server.get('/login',(req,res)=>{
// //     res.render('login')
// // })

// server.post('/login', async (req,res)=>{
//     const { username, email, role, password, number } = req.body;
//     if (![username, email, role, password, number].every(
//         value => typeof value === 'string' && value.trim()
//     )) {
//         return res.status(400).send('Please provide all user details');
//     }

//     const userarr = JSON.parse(fs.readFileSync("user.json", "utf-8"));
//     const normalizedEmail = email.trim().toLowerCase();
//     if (userarr.some(user => user.email.toLowerCase() === normalizedEmail)) {
//         return res.status(409).send('A user with this email already exists');
//     }

//     const hashedPassword = await bcrypt.hash(password, 10);
//     userarr.push({
//         username: username.trim(),
//         email: normalizedEmail,
//         role: role.trim(),
//         pass: hashedPassword,
//         number: number.trim()
//     });
//     fs.writeFileSync("user.json", JSON.stringify(userarr, null, 2));

//     res.redirect('/home');
// })

// server.listen(port,()=>{
//     console.log("server is running on"+port)
// })













































const express = require('express')
const cookieParser = require('cookie-parser')
const check_karse = require('./controlers/postlogin.js')
const { default: mongoose } = require('mongoose')

const server = express()
const port = 5000

server.set('view engine', 'ejs')
server.use(express.urlencoded({ extended: true }))
server.use(cookieParser())

server.get('/', (req, res) => res.redirect('/home'))
server.get('/home', (req, res) => res.render('home'))

server.get('/register', check_karse.getRegister)
server.post('/register', check_karse.postRegister)

server.get('/login', (req, res) => res.render('login', { error: null }))
server.post('/login', check_karse.postLogin)

server.get('/superadmin', check_karse.allow('superadmin'), (req, res) =>
    res.render('superadmin', { message: null }))
server.post('/superadmin/users', check_karse.allow('superadmin'), check_karse.createUser)

server.get('/rector', check_karse.allow('rector'), (req, res) => res.render('rector'))
server.get('/hostel', check_karse.allow('hostel'), (req, res) => res.render('hostel'))

server.post('/logout', (req, res) => {
    res.clearCookie('jwttoken')
    res.redirect('/login')
})


mongoose.connect("mongodb://localhost:27017/aazad_hms_DB").then((err,data)=>{
    console.log("db is conneceted to server successfully")
})

server.listen(port, () => console.log('server is running on http://localhost:' + port))

