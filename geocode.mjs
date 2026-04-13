import fs from 'fs';

const JSON_FILE = './src/data.json';

const delay = ms => new Promise(res => setTimeout(res, ms));

async function geocodeAddress(address) {
  // Extract Dong/Eup for fallback. e.g "흥덕구 복대동 288-6" -> "복대동"
  const dongMatch = address.match(/([가-힣]+(동|읍|면|리)+)/);
  const dong = dongMatch ? dongMatch[1] : '';

  const queries = [
    `${address.replace(/[\d-]/g, '').trim()}, 청주시`, // remove numbers for broader geocoding on nominatim
    `${dong}, 청주시`
  ];

  for (const q of queries) {
    if (!q || q === ', 청주시') continue;
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`;
      const res = await fetch(url, { headers: { 'User-Agent': 'CheongjuApp/1.0' } });
      const data = await res.json();
      if (data && data.length > 0) {
        // add slight random jitter (like 10-20 meters) so pins don't overlap perfectly if they share the exact same dong centroid
        const jitterLat = (Math.random() - 0.5) * 0.002;
        const jitterLng = (Math.random() - 0.5) * 0.002;
        return { 
          lat: parseFloat(data[0].lat) + jitterLat, 
          lng: parseFloat(data[0].lon) + jitterLng 
        };
      }
    } catch(e) {
      console.log(`Failed to fetch for ${q}`);
    }
    await delay(1000); // respect nominatim limits
  }
  return null;
}

async function run() {
  const data = JSON.parse(fs.readFileSync(JSON_FILE, 'utf-8'));
  console.log(`Geocoding ${data.length} locations...`);
  
  for (let item of data) {
    console.log(`Geocoding ${item.name} (${item.address})...`);
    const coords = await geocodeAddress(item.address);
    if (coords) {
      item.lat = coords.lat;
      item.lng = coords.lng;
    } else {
      console.log(`  -> Failed to find coords, keeping original.`);
    }
  }

  fs.writeFileSync(JSON_FILE, JSON.stringify(data, null, 2), 'utf-8');
  console.log('Update complete!');
}

run();
