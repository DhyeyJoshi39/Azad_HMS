const mongoose=require('mongoose')

let userschema=new mongoose.Schema({
    username : {
        type : String
    },
    email : {
        type:String
    },
    pass : {
        type:String
    },
    role : {
        type:String
    },
    number :{
        type:Number
    }
})


const User=mongoose.model('User',userschema);

module.exports = User;


