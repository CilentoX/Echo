const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const keyPath = path.join(__dirname, '.tauri-signing-key');
const exePath = 'C:\\st\\sharestream\\x86_64-pc-windows-msvc\\release\\bundle\\nsis\\Echo_0.1.28_x64-setup.exe';
const version = '0.1.28';

console.log('Key exists:', fs.existsSync(keyPath));
console.log('Exe exists:', fs.existsSync(exePath));

if (!fs.existsSync(keyPath) || !fs.existsSync(exePath)) {
  console.error('Missing required files');
  process.exit(1);
}

// Parse minisign key file to extract secret key bytes
const keyContent = fs.readFileSync(keyPath, 'utf8');
const lines = keyContent.split('\n').filter(function(l) { return l.trim().length > 0; });

if (lines.length < 4) {
  console.error('Invalid minisign key format, expected 4 lines, got:', lines.length);
  process.exit(1);
}

// Line 2 is the base64-encoded header containing the secret key
const headerB64 = lines[1].trim();
const headerBuf = Buffer.from(headerB64, 'base64');
console.log('Header buffer length:', headerBuf.length);

// Minisign unencrypted header: sigAlg(2) + kdfAlg(2) + cksumAlg(2) + keynum(8) + sk(64) + reserved(16) = 94
// sk = seed(32) + publicKey(32)
var seed, pk;
if (headerBuf.length >= 78) {
  seed = headerBuf.subarray(14, 46);
  pk = headerBuf.subarray(46, 78);
} else {
  // Fallback: treat entire decoded content as raw key material
  seed = headerBuf.subarray(0, 32);
  pk = headerBuf.subarray(32, 64);
}

console.log('Seed length:', seed.length);
console.log('PK length:', pk.length);

// Build PKCS8 DER for Ed25519 private key from seed
var pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
var pkcs8Der = Buffer.concat([pkcs8Prefix, seed]);
var privateKeyObj = crypto.createPrivateKey({ key: pkcs8Der, format: 'der', type: 'pkcs8' });

// Read exe and compute blake2b hash (minisign uses blake2b)
var exeData = fs.readFileSync(exePath);
var fileHash = crypto.createHash('blake2b512').update(exeData).digest();

// Sign the hash
var signature = crypto.sign(null, fileHash, privateKeyObj);
var sigB64 = signature.toString('base64');

// Build trusted comment
var timestamp = Math.floor(Date.now() / 1000);
var trustedComment = 'timestamp:' + timestamp + '\tfile:Echo_' + version + '_x64-setup.exe\thashed';

// Global signature: sign(signature_bytes || trusted_comment)
var globalSigData = Buffer.concat([signature, Buffer.from(trustedComment)]);
var globalSig = crypto.sign(null, globalSigData, privateKeyObj);

// Write .sig file in minisign format
var sigContent = 'untrusted comment: signature from minisign secret key\n';
sigContent += sigB64 + '\n';
sigContent += 'trusted comment: ' + trustedComment + '\n';
sigContent += globalSig.toString('base64') + '\n';

var sigPath = exePath + '.sig';
fs.writeFileSync(sigPath, sigContent, 'utf8');
console.log('Signature written to:', sigPath);
console.log('Signature (first 60):', sigB64.substring(0, 60));

// Compute SHA256 checksum for latest.json
var checksum = crypto.createHash('sha256').update(exeData).digest('base64');
console.log('SHA256 checksum:', checksum);

// Read public key for latest.json
var pubKeyB64 = pk.toString('base64');
console.log('Public key:', pubKeyB64);

// Generate latest.json
var latestJson = {
  version: version,
  notes: 'Correcao de canais de voz, auto-update funcional, persistencia de login e melhorias de UI',
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': {
      signature: sigContent.trim(),
      url: 'https://github.com/CilentoX/Echo/releases/download/v' + version + '/Echo_' + version + '_x64-setup.exe',
      checksum: checksum
    }
  }
};

var latestPath = path.join(__dirname, 'latest.json');
fs.writeFileSync(latestPath, JSON.stringify(latestJson, null, 2) + '\n');
console.log('latest.json written to:', latestPath);
console.log('DONE');
