const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const Hostel = require('../models/hostel')

const HOSTELS_FILE = path.join(__dirname, '..', 'hostel.json')

async function migrateHostels() {
    await mongoose.connect('mongodb://localhost:27017/aazad_hms_DB')
    await Hostel.init()

    const hostels = JSON.parse(fs.readFileSync(HOSTELS_FILE, 'utf8'))
    let inserted = 0

    for (const hostel of hostels) {
        const result = await Hostel.updateOne(
            { hostel_email: hostel.hostel_email },
            { $setOnInsert: hostel },
            { upsert: true }
        )
        inserted += result.upsertedCount
    }

    console.log(`Imported ${inserted} hostel(s); ${hostels.length} legacy record(s) checked.`)
}

migrateHostels()
    .catch(error => {
        console.error('Hostel migration failed:', error)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
