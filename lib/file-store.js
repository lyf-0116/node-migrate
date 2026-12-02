'use strict'

const fs = require('fs')
const hasOwnProperty = Object.prototype.hasOwnProperty

module.exports = FileStore

function FileStore (path) {
  this.path = path
}

/**
 * Save the migration data.
 *
 * @api public
 */

FileStore.prototype.save = function (set, fn) {
  const json = JSON.stringify({
    lastRun: set.lastRun,
    migrations: set.migrations
  }, null, '  ')
  const tmp = this.path + '.tmp'

  // Write to a temporary file and rename it into place, so a crash
  // mid-write can never leave a truncated store file behind
  fs.writeFile(tmp, json, (err) => {
    if (err) return fn(err)
    fs.rename(tmp, this.path, fn)
  })
}

/**
 * Load the migration data and call `fn(err, obj)`.
 *
 * @param {Function} fn
 * @return {Type}
 * @api public
 */

FileStore.prototype.load = function (fn) {
  fs.readFile(this.path, 'utf8', function (err, json) {
    if (err) {
      // No store file means nothing was ever saved
      if (err.code === 'ENOENT') return fn(null, {})
      return fn(err)
    }

    let store
    try {
      store = JSON.parse(json)
    } catch (err) {
      // The file exists but is not valid JSON: it is corrupt
      return fn(err)
    }

    // Check if old format and convert if needed
    if (!hasOwnProperty.call(store, 'lastRun') && hasOwnProperty.call(store, 'pos')) {
      if (store.pos === 0) {
        store.lastRun = null
      } else {
        if (store.pos > store.migrations.length) {
          return fn(new Error('Store file contains invalid pos property'))
        }

        store.lastRun = store.migrations[store.pos - 1].title
      }

      // In-place mutate the migrations in the array
      store.migrations.forEach(function (migration, index) {
        if (index < store.pos) {
          migration.timestamp = Date.now()
        }
      })
    }

    // Check if does not have required properties
    if (!hasOwnProperty.call(store, 'lastRun') || !hasOwnProperty.call(store, 'migrations')) {
      return fn(new Error('Invalid store file'))
    }

    return fn(null, store)
  })
}
