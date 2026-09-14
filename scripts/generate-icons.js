const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const iconsDir = path.join(__dirname, '..', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Generate SVG
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.35"/>
    </filter>
    <filter id="glowCyan" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#38bdf8" flood-opacity="0.6"/>
    </filter>
    <filter id="glowGreen" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#34d399" flood-opacity="0.6"/>
    </filter>
  </defs>

  <!-- Background Squircle -->
  <rect x="2" y="2" width="124" height="124" rx="28" fill="url(#bgGrad)" stroke="#38bdf8" stroke-width="3"/>
  
  <!-- "SVN" Bold Text Header -->
  <text x="64" y="48" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Arial Black', sans-serif" font-weight="900" font-size="34" text-anchor="middle" letter-spacing="1.5" filter="url(#shadow)">SVN</text>

  <!-- Slider Track 1 (QA) -->
  <line x1="24" y1="76" x2="104" y2="76" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round"/>
  <!-- QA Knob (Right) -->
  <circle cx="92" cy="76" r="11" fill="#38bdf8" filter="url(#glowCyan)"/>
  <circle cx="92" cy="76" r="5" fill="#ffffff"/>

  <!-- Slider Track 2 (PDN) -->
  <line x1="24" y1="100" x2="104" y2="100" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round"/>
  <!-- PDN Knob (Left) -->
  <circle cx="36" cy="100" r="11" fill="#34d399" filter="url(#glowGreen)"/>
  <circle cx="36" cy="100" r="5" fill="#ffffff"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgContent);
console.log('Generated icon.svg');

// On Windows, invoke PowerShell generator for pixel-perfect standard PNGs
const psScript = path.join(__dirname, 'generate-icons.ps1');
if (fs.existsSync(psScript)) {
  try {
    execSync(`powershell -ExecutionPolicy Bypass -File "${psScript}"`, { stdio: 'inherit' });
  } catch (err) {
    console.warn('PowerShell generator warning:', err.message);
  }
}
