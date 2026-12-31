const express=require('express')
const jwt=require('jsonwebtoken')
const bcrypt=require('bcryptjs')
const cookieParser=require('cookie-parser')
const fs = require('fs')


const postlogin = require('./controlers/postlogin.js');
const server=express()

const port =5000;
server.get('/',(req,res)=>{
    res.send('server is running on ')
})

server.use(express.json());

server.use(express.urlencoded({ extended: true }));

server.use(cookieParser());

server.set('view engine','ejs')



server.use((req,res,next)=>{
    console.log("middleware bann gaya")
    next();
})
server.use('/home',(req,res,next)=>{
    console.log("middleware bann gaya function specific")
    next();
})



server.get('/home',(req,res)=>{
    res.render('home')
})

server.get('/login',(req,res)=>{
    res.render('login')
})

server.post('/register', async (req,res)=>{
    const { username, email, role, password, number } = req.body;
    if (![username, email, role, password, number].every(
        value => typeof value === 'string' && value.trim()
    )) {
        return res.status(400).send('Please provide all user details');
    }

    const userarr = JSON.parse(fs.readFileSync("user.json", "utf-8"));
    const normalizedEmail = email.trim().toLowerCase();
    if (userarr.some(user => user.email.toLowerCase() === normalizedEmail)) {
        return res.status(409).send('A user with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    userarr.push({
        username: username.trim(),
        email: normalizedEmail,
        role: role.trim(),
        pass: hashedPassword,
        number: number.trim()
    });
    fs.writeFileSync("user.json", JSON.stringify(userarr, null, 2));

    res.redirect('/home');
})

server.listen(port,()=>{
    console.log("server is running on"+port)
})