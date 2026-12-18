/* Writes each script's content hash into its ?v= in index.html, so that changing any file under js/ also changes
   index.html: installed copies then see a new version (sw.js compares index.html) and the browser cache never serves
   an old script with a new page. Run after editing anything in js/:   node tools/stamp.js
   tests/sw.test.js fails if a stamp is out of date. Not part of the app. */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var ROOT = path.join(__dirname, '..');
function hash(rel){ return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 10); }
function stamped(html){
  return html.replace(/<script src="(js\/[\w-]+\.js)\?v=[0-9a-f]*"><\/script>/g, function(m, rel){ return '<script src="' + rel + '?v=' + hash(rel) + '"></script>'; });
}
if (require.main === module){
  var f = path.join(ROOT, 'index.html'), old = fs.readFileSync(f, 'utf8'), now = stamped(old);
  if (now !== old){ fs.writeFileSync(f, now); console.log('index.html: script stamps updated'); } else console.log('index.html: stamps already up to date');
}
module.exports = { stamped: stamped, hash: hash };
