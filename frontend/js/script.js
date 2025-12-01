/**
 * Sidebar elements
 */
const sidebar = document.getElementById('sidebarPanel');
const btnToggle = document.getElementById('toggleSidebar');
const btnClose = document.getElementById('closeSidebar');

btnToggle.addEventListener('click', () => {
    sidebar.classList.remove('closed');
});

btnClose.addEventListener('click', () => {
    sidebar.classList.add('closed');
});

/**
 * Initialize map
 */
const map = L.map('map', { zoomControl: false }).setView([-6.9175, 107.6191], 13);
L.control.zoom({ position: 'topright' }).addTo(map);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);

const API_URL = 'http://localhost:3000/api/locations';
let tempMarker = null;

/**
 * Custom icons
 */
const savedIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
});

const tempIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
});

/**
 * Load all saved locations and render markers
 * @async
 * @returns {Promise<void>}
 */
async function loadLocations() {
    map.eachLayer((layer) => {
        if (layer instanceof L.Marker && layer !== tempMarker) {
            map.removeLayer(layer);
        }
    });

    try {
        const res = await fetch(API_URL);
        const result = await res.json();
        document.getElementById('totalLocations').innerText = result.data.length;

        result.data.forEach(loc => {
            const popupContent = `
                <div style="min-width: 150px">
                    <h3 style="margin:0 0 5px 0;">${loc.name}</h3>
                    <p style="margin:0; font-size:12px; color:#555;">${loc.description || '-'}</p>
                    <span style="font-size:10px; background:#eee; padding:2px 5px; border-radius:3px;">${loc.category}</span>
                    <hr style="margin: 8px 0; border:0; border-top:1px solid #eee;">
                    <div style="display:flex; gap:5px;">
                        <button onclick="editLoc(${loc.id}, '${loc.name}', '${loc.description}', '${loc.category}')" style="flex:1; background:orange; color:white; border:none; padding:5px; cursor:pointer; border-radius:3px;">Edit</button>
                        <button onclick="hapusLoc(${loc.id})" style="flex:1; background:red; color:white; border:none; padding:5px; cursor:pointer; border-radius:3px;">Hapus</button>
                    </div>
                </div>
            `;

            L.marker([loc.latitude, loc.longitude], { icon: savedIcon })
                .addTo(map)
                .bindPopup(popupContent);
        });
    } catch (err) {
        console.error("Gagal load data", err);
    }
}

/**
 * Set the temporary draggable marker for new location
 * @param {number} lat
 * @param {number} lng
 */
function setTempMarker(lat, lng) {
    if (tempMarker) map.removeLayer(tempMarker);

    tempMarker = L.marker([lat, lng], { draggable: true, icon: tempIcon }).addTo(map);

    sidebar.classList.remove('closed');
    updateFormInput(lat, lng);

    tempMarker.on('dragend', function (e) {
        const pos = e.target.getLatLng();
        updateFormInput(pos.lat, pos.lng);
    });

    tempMarker.bindPopup("<b>Lokasi Baru</b><br>Geser untuk sesuaikan, isi form di sidebar untuk simpan.").openPopup();
}

/**
 * Update form inputs for latitude & longitude
 * @param {number} lat
 * @param {number} lng
 */
function updateFormInput(lat, lng) {
    document.getElementById('addLat').value = lat;
    document.getElementById('addLng').value = lng;
}

map.on('click', (e) => {
    setTempMarker(e.latlng.lat, e.latlng.lng);
});

document.getElementById('btnSearch').addEventListener('click', async () => {
    const query = document.getElementById('searchInput').value;
    if (!query) return;

    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${query}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.length > 0) {
        const { lat, lon, display_name } = data[0];
        const latFloat = parseFloat(lat);
        const lngFloat = parseFloat(lon);

        map.setView([latFloat, lngFloat], 16);
        setTempMarker(latFloat, lngFloat);
        document.getElementById('addName').value = display_name.split(',')[0];
    } else {
        alert("Lokasi tidak ditemukan");
    }
});

document.getElementById('btnGPS').addEventListener('click', () => {
    if (!navigator.geolocation) return alert("Browser tidak support GPS");

    navigator.geolocation.getCurrentPosition((pos) => {
        const { latitude, longitude } = pos.coords;
        map.setView([latitude, longitude], 18);
        setTempMarker(latitude, longitude);
        document.getElementById('addName').value = "Lokasi Saya";
    });
});

/**
 * Submit new location
 */
document.getElementById('addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const lat = document.getElementById('addLat').value;
    const lng = document.getElementById('addLng').value;

    if (!lat || !lng) return alert("Pilih lokasi di peta dulu!");

    const data = {
        name: document.getElementById('addName').value,
        description: document.getElementById('addDesc').value,
        latitude: lat,
        longitude: lng,
        category: document.getElementById('addCategory').value
    };

    await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });

    alert("✅ Tersimpan!");
    document.getElementById('addForm').reset();
    document.getElementById('searchInput').value = '';

    if (tempMarker) {
        map.removeLayer(tempMarker);
        tempMarker = null;
    }

    loadLocations();
});

/**
 * Delete location
 * @param {number} id
 */
window.hapusLoc = async (id) => {
    if (confirm("Hapus lokasi ini?")) {
        await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        loadLocations();
    }
};

const modal = document.getElementById('editModal');
document.querySelector('.close-btn-modal').onclick = () => modal.style.display = 'none';

/**
 * Open edit modal with existing data
 * @param {number} id
 * @param {string} name
 * @param {string} desc
 * @param {string} cat
 */
window.editLoc = (id, name, desc, cat) => {
    document.getElementById('editId').value = id;
    document.getElementById('editName').value = name;
    document.getElementById('editDesc').value = (desc === 'null') ? '' : desc;
    document.getElementById('editCategory').value = cat;
    modal.style.display = 'block';
};

/**
 * Update location data
 */
document.getElementById('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editId').value;

    const data = {
        name: document.getElementById('editName').value,
        description: document.getElementById('editDesc').value,
        category: document.getElementById('editCategory').value
    };

    await fetch(`${API_URL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });

    alert("✅ Data terupdate!");
    modal.style.display = 'none';
    loadLocations();
});

loadLocations();
