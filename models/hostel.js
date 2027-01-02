const mongoose = require('mongoose')

const hostelSchema = new mongoose.Schema({
    hostel_id: {
        type: String,
        required: true,
        unique: true
    },
    hostel_name: {
        type: String,
        required: true,
        trim: true
    },
    hostel_email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    hostel_password: {
        type: String,
        required: true
    },
    rector: {
        type: String,
        default: ''
    }
})

module.exports = mongoose.model('Hostel', hostelSchema)
