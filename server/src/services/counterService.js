const Counter = require('../models/Counter');

// Atomic $inc on a single document gives gap-free-enough, collision-free numbers under concurrency.
async function nextNumber(prefix, date = new Date()) {
  const year = date.getFullYear();
  const key = `${prefix}-${year}`;
  const options = { new: true, upsert: true };
  const bump = () => Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, options);
  let counter;
  try {
    counter = await bump();
  } catch (err) {
    // Two requests upserting the very first counter of the year can collide once; retrying is safe.
    if (err.code !== 11000) throw err;
    counter = await bump();
  }
  return `${key}-${String(counter.seq).padStart(4, '0')}`;
}

module.exports = { nextNumber };
