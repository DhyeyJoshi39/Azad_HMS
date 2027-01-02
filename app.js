







//v3/





const express = require('express')
const cookieParser = require('cookie-parser')
const check_karse = require('./controlers/postlogin.js')
const { default: mongoose } = require('mongoose')
const User = require('./models/userschema')

const server = express()
const port = 5000

server.set('view engine', 'ejs')
server.use(express.urlencoded({ extended: true }))
server.use(cookieParser())

server.get('/', (req, res) => res.redirect('/home'))
server.get('/home', async (req, res, next) => {
    try {
        const allusers = await User.find({ username: 'bhrugu' })
        console.log(allusers)
        res.render('home', { allusers })
    } catch (error) {
        next(error)
    }
})

server.get('/register', check_karse.getRegister)
server.post('/register', check_karse.postRegister)

server.get('/login', (req, res) => res.render('login', { error: null }))
server.post('/login', check_karse.postLogin)

// one page per role, only that role can open it
server.get('/superadmin', check_karse.allow('superadmin'), check_karse.getSuperadmin)
for (const role of ['hostel', 'rector', 'student']) {
    server.get('/' + role, check_karse.allow(role), (req, res) => res.render(role, { message: null }))
}
server.post('/superadmin/users', check_karse.allow('superadmin'), check_karse.appointHostel)
server.post('/superadmin/rectors', check_karse.allow('superadmin'), check_karse.appointRectorToHostel)
server.post('/hostel/users', check_karse.allow('hostel'), check_karse.appointRector)
server.post('/rector/users', check_karse.allow('rector'), check_karse.appointStudent)

server.post('/logout', (req, res) => {
    res.clearCookie('jwttoken')
    res.redirect('/login')
})


mongoose.connect("mongodb://localhost:27017/aazad_hms_DB").then(()=>{
    console.log("db is conneceted to server successfully")
}).catch(error => {
    console.error('MongoDB connection failed:', error)
})

server.listen(port, () => console.log('server is running on http://localhost:' + port))
