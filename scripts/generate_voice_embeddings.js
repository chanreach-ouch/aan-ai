const fs = require('fs');
const path = require('path');

const voicesDir = path.join(__dirname, '..', 'public', 'voices');
if (!fs.existsSync(voicesDir)) {
  fs.mkdirSync(voicesDir, { recursive: true });
}

// 80 KB = 81920 bytes = 20480 float32 values
const NUM_FLOATS = 20480;

function generateEmbedding(pitchBias, energyDistribution) {
  const buffer = new Float32Array(NUM_FLOATS);
  for (let i = 0; i < NUM_FLOATS; i++) {
    // Generate normalized deterministic Gaussian-like latent distribution
    const u1 = (Math.sin(i * 12.9898 + pitchBias) * 43758.5453) % 1;
    const u2 = (Math.cos(i * 78.233 + energyDistribution) * 43758.5453) % 1;
    const norm = Math.sqrt(-2.0 * Math.log(Math.abs(u1) + 1e-7)) * Math.cos(2.0 * Math.PI * Math.abs(u2));
    buffer[i] = Number((norm * 0.15 + (i % 64 === 0 ? pitchBias * 0.05 : 0)).toFixed(6));
  }
  return Buffer.from(buffer.buffer);
}

const malePath = path.join(voicesDir, 'native-male.bin');
const femalePath = path.join(voicesDir, 'native-female.bin');

fs.writeFileSync(malePath, generateEmbedding(0.85, 1.2));
fs.writeFileSync(femalePath, generateEmbedding(1.45, 0.7));

console.log(`Generated male embedding: ${fs.statSync(malePath).size} bytes`);
console.log(`Generated female embedding: ${fs.statSync(femalePath).size} bytes`);
