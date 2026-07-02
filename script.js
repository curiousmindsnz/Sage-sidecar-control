// --- Application State ---
let isEditMode = false;
let map;
let mapMarkers = [];
let activeSlideId = null;

// --- Map Layer Definitions ---
const tileLayers = {
    voyager: L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CartoDB',
        subdomains: 'abcd',
        maxZoom: 20
    }),
    streets: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, USGS, and the GIS User Community',
        maxZoom: 20
    }),
    topo: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, TomTom, and others',
        maxZoom: 20
    }),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        maxZoom: 20
    }),
    dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CartoDB',
        subdomains: 'abcd',
        maxZoom: 20
    })
};

let currentTileLayer = tileLayers.voyager;

// --- Map Rotation State ---
let mapRotation = 0;
let isRotating = false;
let startAngle = 0;
let startRotation = 0;

// --- Custom Marker Icon Generator ---
function getMarkerIcon(isActive) {
    return L.divIcon({
        className: `custom-marker ${isActive ? 'active-marker bounce-6s' : ''}`,
        html: `
            <div class="marker-pin-wrapper">
                <div class="marker-pin"></div>
                <div class="marker-dot"></div>
            </div>
        `,
        iconSize: [30, 42],
        iconAnchor: [15, 42],
        popupAnchor: [0, -38],
        tooltipAnchor: [0, -42]
    });
}

// --- Map Rotation (Right-Click Drag Globe style) ---
function initMapRotation() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) return;

    function getMouseAngle(e, rect) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        return Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    }

    mapContainer.addEventListener('mousedown', (e) => {
        if (e.button === 2) { // Right Click
            isRotating = true;
            const rect = mapContainer.getBoundingClientRect();
            startAngle = getMouseAngle(e, rect);
            startRotation = mapRotation;
            mapContainer.style.cursor = 'grabbing';
            e.preventDefault();
            e.stopPropagation();
        }
    });

    window.addEventListener('mousemove', (e) => {
        if (!isRotating) return;
        const rect = mapContainer.getBoundingClientRect();
        const currentAngle = getMouseAngle(e, rect);
        const angleDiff = currentAngle - startAngle;
        
        mapRotation = (startRotation + angleDiff) % 360;
        mapContainer.style.transform = `rotate(${mapRotation}deg) scale(1.3)`;

        // Update compass needle immediately to reflect true North
        const needle = document.getElementById('compassNeedle');
        if (needle) {
            needle.style.transform = `rotate(${-mapRotation}deg)`;
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 2 && isRotating) {
            isRotating = false;
            mapContainer.style.cursor = '';
        }
    });

    mapContainer.addEventListener('contextmenu', (e) => {
        e.preventDefault(); // Prevent standard right-click context menu
    });
}

// --- Map Options (Tile Layer Switcher) ---
function initMapLayerSwitcher() {
    const switcher = document.getElementById('mapLayerSwitcher');
    if (!switcher) return;

    switcher.addEventListener('click', (e) => {
        const btn = e.target.closest('.layer-btn');
        if (!btn) return;

        const layerKey = btn.getAttribute('data-layer');
        if (!tileLayers[layerKey]) return;

        // Remove active class from other buttons
        switcher.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
        // Add to clicked button
        btn.classList.add('active');

        // Swap Leaflet layers
        map.removeLayer(currentTileLayer);
        currentTileLayer = tileLayers[layerKey];
        currentTileLayer.addTo(map);
    });
}

// --- Compass Controller ---
function initCompass() {
    let lastLatLng = null;

    map.on('movestart', () => {
        lastLatLng = map.getCenter();
    });

    map.on('move', () => {
        if (!lastLatLng) return;
        const currentLatLng = map.getCenter();
        const dy = currentLatLng.lat - lastLatLng.lat;
        const dx = currentLatLng.lng - lastLatLng.lng;
        
        if (dx !== 0 || dy !== 0) {
            // Calculate direction angle of map translation (dx is east-west, dy is north-south)
            let angle = Math.atan2(dx, dy) * (180 / Math.PI);
            
            const needle = document.getElementById('compassNeedle');
            if (needle) {
                needle.style.transform = `rotate(${angle - mapRotation}deg)`;
            }
        }
        lastLatLng = currentLatLng;
    });

    map.on('moveend', () => {
        const needle = document.getElementById('compassNeedle');
        if (needle) {
            // Snap needle back to dynamic North (taking map rotation into account)
            needle.style.transform = `rotate(${-mapRotation}deg)`;
        }
    });
}

// Default / initial story data
let storyData = {
    title: "My Scenic NYC Journey",
    subtitle: "A professional narrative-driven GIS sidecar experience exploring New York's iconic spots.",
    slides: [
        {
            id: "slide_1",
            title: "Welcome to New York City",
            tooltip: "🗽 Welcome to NYC!",
            notes: "New York City comprises 5 boroughs sitting where the Hudson River meets the Atlantic Ocean. At its core is Manhattan, a densely populated borough that's among the world's major commercial, financial and cultural centers.\n\nEnjoy the immersion as you scroll. The map on the right will smoothly re-center and zoom to highlight different points of interest as you read along!",
            lat: 40.7128,
            lng: -74.0060,
            zoom: 12
        },
        {
            id: "slide_2",
            title: "Strolling through Central Park",
            tooltip: "🌳 Central Park Oasis",
            notes: "Central Park is an urban park in Manhattan, New York City, located between the Upper West Side and the Upper East Side. It is the most visited urban park in the United States, with an estimated 42 million visitors annually.\n\nIt features walking paths, direct lakes, scenic bridges, and beautiful trees, offering an oasis of nature in the midst of a towering metropolis.",
            lat: 40.785091,
            lng: -73.968285,
            zoom: 15
        },
        {
            id: "slide_3",
            title: "Summiting the Empire State Building",
            tooltip: "🏢 Empire State Building",
            notes: "The Empire State Building is a 102-story Art Deco skyscraper in Midtown Manhattan. Completed in 1931, it stands as an enduring symbol of American ingenuity and is a globally recognized landmark.\n\nFrom the 86th and 102nd floors, visitors get unparalleled 360-degree views of the entire tri-state area.",
            lat: 40.748440,
            lng: -73.985664,
            zoom: 16
        },
        {
            id: "slide_4",
            title: "Bustling Times Square",
            tooltip: "✨ Times Square Lights",
            notes: "Times Square is a major commercial intersection, tourist destination, entertainment center, and neighborhood in Midtown Manhattan. It is brightly adorned with massive digital billboards and advertisements.\n\nKnown as 'The Crossroads of the World', it is one of the world's most visited tourist attractions.",
            lat: 40.758895,
            lng: -73.985131,
            zoom: 16
        }
    ]
};

// --- DOM Elements ---
const storyTitleEl = document.getElementById('storyTitle');
const coverTitleEl = document.getElementById('coverTitle');
const coverSubtitleEl = document.getElementById('coverSubtitle');
const slidesContainer = document.getElementById('slidesContainer');
const toggleEditBtn = document.getElementById('toggleEditBtn');
const exportBtn = document.getElementById('exportBtn');
const importFileEl = document.getElementById('importFile');
const editorActions = document.getElementById('editorActions');
const addSlideBtn = document.getElementById('addSlideBtn');
const mapEditorOverlay = document.getElementById('mapEditorOverlay');
const captureViewBtn = document.getElementById('captureViewBtn');
const narrativePanel = document.getElementById('narrativePanel');

// --- Initialization ---
function init() {
    // Load from local storage if available
    const savedData = localStorage.getItem('arcgis_story_data');
    if (savedData) {
        try {
            storyData = JSON.parse(savedData);
        } catch (e) {
            console.error("Error parsing saved story data", e);
        }
    }

    // Initialize Leaflet Map
    map = L.map('map', {
        zoomControl: true,
        scrollWheelZoom: true
    }).setView([storyData.slides[0].lat, storyData.slides[0].lng], storyData.slides[0].zoom);

    // Apply the active layer
    currentTileLayer.addTo(map);

    // Initialize Map Options Controls, Rotation & Compass
    initMapLayerSwitcher();
    initMapRotation();
    initCompass();

    // Listen for import events
    importFileEl.addEventListener('change', handleImport);

    // Event listeners for Edit Mode
    toggleEditBtn.addEventListener('click', toggleEditMode);
    addSlideBtn.addEventListener('click', addNewSlide);
    captureViewBtn.addEventListener('click', captureCurrentMapView);
    exportBtn.addEventListener('click', exportStory);

    // Header title synchronization
    storyTitleEl.addEventListener('input', (e) => {
        storyData.title = e.target.textContent;
        coverTitleEl.textContent = e.target.textContent;
        saveToLocalStorage();
    });

    // Render original story
    renderStory();

    // Setup scrollytelling listeners
    setupScrollytelling();
}

// --- Render Story & Panel Slides ---
function renderStory() {
    // Update Header and Cover Titles
    storyTitleEl.textContent = storyData.title;
    coverTitleEl.textContent = storyData.title;
    coverSubtitleEl.textContent = storyData.subtitle;

    // Remove existing markers
    clearMapMarkers();

    // Clear slides list
    slidesContainer.innerHTML = '';

    storyData.slides.forEach((slide, index) => {
        const isActive = slide.id === activeSlideId;
        // Create Leaflet Marker with Custom Pin
        const marker = L.marker([slide.lat, slide.lng], {
            icon: getMarkerIcon(isActive)
        }).addTo(map);
        marker.bindPopup(`<strong>${slide.title}</strong>`);
        
        // Add dynamic hover tooltip showing both the place name (title) in bold and any custom tooltip description
        let hoverText = `<strong class="tooltip-title">${slide.title}</strong>`;
        if (slide.tooltip && slide.tooltip.trim() !== "") {
            hoverText += `<div class="tooltip-subtitle">${slide.tooltip}</div>`;
        }

        marker.bindTooltip(hoverText, {
            permanent: false,
            direction: 'top',
            offset: [0, -10]
        });

        marker.on('click', () => {
            scrollToSlide(slide.id);
        });
        mapMarkers.push({ id: slide.id, marker: marker });

        // Build HTML for the slide container
        const slideEl = document.createElement('div');
        slideEl.className = `narrative-slide ${slide.id === activeSlideId ? 'active' : ''}`;
        slideEl.setAttribute('data-id', slide.id);
        slideEl.id = `panel_${slide.id}`;

        // Link hovering over the narrative slide card to open/close map tooltips
        slideEl.addEventListener('mouseenter', () => {
            const markerMatch = mapMarkers.find(me => me.id === slide.id);
            if (markerMatch) {
                markerMatch.marker.openTooltip();
                markerMatch.marker.getElement()?.classList.add('hover-marker');
            }
        });

        slideEl.addEventListener('mouseleave', () => {
            const markerMatch = mapMarkers.find(me => me.id === slide.id);
            if (markerMatch) {
                if (slide.id !== activeSlideId) {
                    markerMatch.marker.closeTooltip();
                }
                markerMatch.marker.getElement()?.classList.remove('hover-marker');
            }
        });

        if (isEditMode) {
            // Edit Mode Form
            slideEl.innerHTML = `
                <div class="slide-edit-mode">
                    <div class="slide-card-header">
                        <span>Slide #${index + 1}</span>
                        <div class="slide-actions">
                            <button title="Delete Slide" class="delete-slide-btn" onclick="deleteSlide('${slide.id}')">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    <input 
                        type="text" 
                        class="slide-input-title" 
                        value="${slide.title}" 
                        placeholder="Enter Slide Title..."
                        oninput="updateSlideData('${slide.id}', 'title', this.value)"
                    >
                    <input 
                        type="text" 
                        class="slide-input-tooltip" 
                        value="${slide.tooltip || ''}" 
                        placeholder="Enter Marker Hover Text (Tooltip)..."
                        oninput="updateSlideData('${slide.id}', 'tooltip', this.value)"
                    >
                    <textarea 
                        class="slide-input-notes" 
                        placeholder="Write your story/narrative here reference this location..."
                        oninput="updateSlideData('${slide.id}', 'notes', this.value)"
                    >${slide.notes}</textarea>
                    <div class="slide-geo-indicator">
                        <i class="fa-solid fa-location-dot"></i> Lat: ${slide.lat.toFixed(4)}, Lng: ${slide.lng.toFixed(4)} (Zoom: ${slide.zoom})
                    </div>
                </div>
            `;
        } else {
            // Read Mode View
            slideEl.innerHTML = `
                <div class="slide-view-mode">
                    <h3>${slide.title || 'Untitled Location'}</h3>
                    <div class="slide-notes">${formatMarkdown(slide.notes || '')}</div>
                </div>
            `;
        }

        // Add Click listener to focus map when clicked
        slideEl.addEventListener('click', () => {
            selectActiveSlide(slide.id);
        });

        slidesContainer.appendChild(slideEl);
    });

    // Make Cover Section editable in Edit Mode
    coverTitleEl.contentEditable = isEditMode;
    coverSubtitleEl.contentEditable = isEditMode;
    storyTitleEl.contentEditable = isEditMode;

    if (isEditMode) {
        coverTitleEl.addEventListener('input', (e) => {
            storyData.title = e.target.textContent;
            storyTitleEl.textContent = e.target.textContent;
            saveToLocalStorage();
        });
        coverSubtitleEl.addEventListener('input', (e) => {
            storyData.subtitle = e.target.textContent;
            saveToLocalStorage();
        });
    }

    // Set first slide active if none selected
    if (!activeSlideId && storyData.slides.length > 0) {
        activeSlideId = storyData.slides[0].id;
    }
}

// --- Toggle Edit & Preview Modes ---
function toggleEditMode() {
    isEditMode = !isEditMode;

    if (isEditMode) {
        // Prepare to Edit
        toggleEditBtn.innerHTML = '<i class="fa-solid fa-eye"></i> Preview Story';
        toggleEditBtn.className = 'btn btn-primary';
        editorActions.style.display = 'block';
        mapEditorOverlay.style.display = 'block';
        narrativePanel.classList.add('editing-active');
    } else {
        // Return to Preview
        toggleEditBtn.innerHTML = '<i class="fa-solid fa-pen"></i> Edit Story';
        toggleEditBtn.className = 'btn btn-secondary';
        editorActions.style.display = 'none';
        mapEditorOverlay.style.display = 'none';
        narrativePanel.classList.remove('editing-active');
        saveToLocalStorage();
    }

    renderStory();
    if (activeSlideId) {
        selectActiveSlide(activeSlideId, true);
    }
}

// --- Scrollytelling Setup ---
let isScrollingToSlide = false;

function setupScrollytelling() {
    // Scroll event on narrativePanel to find active slide
    narrativePanel.addEventListener('scroll', () => {
        if (isEditMode || isScrollingToSlide) return;

        const panelHeight = narrativePanel.clientHeight;
        const panelMidpoint = narrativePanel.scrollTop + (panelHeight / 2);

        // Find which slide container overlaps with midpoint
        let closestSlide = null;
        let minDistance = Infinity;

        const slides = slidesContainer.querySelectorAll('.narrative-slide');
        slides.forEach(slideEl => {
            const slideTop = slideEl.offsetTop;
            const slideHeight = slideEl.clientHeight;
            const slideCenter = slideTop + (slideHeight / 2);
            
            const distance = Math.abs(panelMidpoint - slideCenter);
            if (distance < minDistance) {
                minDistance = distance;
                closestSlide = slideEl.getAttribute('data-id');
            }
        });

        // Also check Cover Section
        const coverEl = document.getElementById('storyCover');
        const coverCenter = coverEl.offsetTop + (coverEl.clientHeight / 2);
        if (Math.abs(panelMidpoint - coverCenter) < minDistance) {
            // Re-center map to main view if scrolled back to cover
            closestSlide = 'cover';
        }

        if (closestSlide && closestSlide !== activeSlideId) {
            if (closestSlide === 'cover') {
                activeSlideId = 'cover';
                document.querySelectorAll('.narrative-slide').forEach(s => s.classList.remove('active'));
                map.flyTo([storyData.slides[0].lat, storyData.slides[0].lng], storyData.slides[0].zoom - 1, {
                    animate: true,
                    duration: 1.5
                });
            } else {
                selectActiveSlide(closestSlide, false); // don't scroll again on scroll
            }
        }
    });
}

// --- Actions: Slide Updates ---
function selectActiveSlide(slideId, scrollIntoView = false) {
    if (slideId === 'cover') return;

    activeSlideId = slideId;

    // Update marker icons to highlight active
    mapMarkers.forEach(me => {
        const isActive = me.id === slideId;
        me.marker.setIcon(getMarkerIcon(isActive));
    });

    // Sync highlight class UI
    document.querySelectorAll('.narrative-slide').forEach(s => {
        if (s.getAttribute('data-id') === slideId) {
            s.classList.add('active');
        } else {
            s.classList.remove('active');
        }
    });

    const slide = storyData.slides.find(s => s.id === slideId);
    if (slide) {
        // Smooth transitions to coordinates
        map.flyTo([slide.lat, slide.lng], slide.zoom, {
            animate: true,
            duration: 1.5
        });

        // Open popup
        const markerMatch = mapMarkers.find(me => me.id === slideId);
        if (markerMatch) {
            setTimeout(() => {
                markerMatch.marker.openPopup();
            }, 800);
        }
    }

    // Scroll container to slide top if explicitly requested (e.g. click from marker)
    if (scrollIntoView) {
        const slideEl = document.getElementById(`panel_${slideId}`);
        if (slideEl) {
            isScrollingToSlide = true;
            slideEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => { isScrollingToSlide = false; }, 800);
        }
    }
}

// Scroll panel helper
function scrollToSlide(slideId) {
    selectActiveSlide(slideId, true);
}

// Update text data of a slide in real time
window.updateSlideData = function(slideId, key, value) {
    const slide = storyData.slides.find(s => s.id === slideId);
    if (slide) {
        slide[key] = value;
        saveToLocalStorage();

        // Update popup titles in live view
        if (key === 'title') {
            const markerMatch = mapMarkers.find(me => me.id === slideId);
            if (markerMatch) {
                markerMatch.marker.bindPopup(`<strong>${value || 'Untitled Location'}</strong>`);
                // If there's no custom tooltip, fall back to sliding titles automatically
                if (!slide.tooltip) {
                    markerMatch.marker.setTooltipContent(value || 'Untitled Location');
                }
            }
        }
        if (key === 'tooltip') {
            const markerMatch = mapMarkers.find(me => me.id === slideId);
            if (markerMatch) {
                const hoverText = value !== "" ? value : (slide.title || 'Untitled Location');
                markerMatch.marker.setTooltipContent(hoverText);
            }
        }
    }
};

// Add slide
function addNewSlide() {
    const currentCenter = map.getCenter();
    const currentZoom = map.getZoom();
    const newId = 'slide_' + Date.now();

    storyData.slides.push({
        id: newId,
        title: "New Story Location",
        tooltip: "📍 Hover Hint",
        notes: "Write your narratives here about this specific mapped location...",
        lat: currentCenter.lat,
        lng: currentCenter.lng,
        zoom: currentZoom
    });

    activeSlideId = newId;
    renderStory();
    saveToLocalStorage();

    // Scroll to new slide
    setTimeout(() => {
        selectActiveSlide(newId, true);
    }, 100);
}

// Delete slide
window.deleteSlide = function(slideId) {
    if (storyData.slides.length <= 1) {
        alert("Your story map needs to have at least one sidecar geographic point.");
        return;
    }

    if (confirm("Are you sure you want to delete this story slide?")) {
        const index = storyData.slides.findIndex(s => s.id === slideId);
        storyData.slides.splice(index, 1);

        if (activeSlideId === slideId) {
            activeSlideId = storyData.slides[0].id;
        }

        renderStory();
        saveToLocalStorage();
        selectActiveSlide(activeSlideId, true);
    }
};

// Capture Current Map View Controller
function captureCurrentMapView() {
    if (!activeSlideId) {
        alert("Please click and select a card-slide first to associate the map coordinates.");
        return;
    }

    const slide = storyData.slides.find(s => s.id === activeSlideId);
    if (slide) {
        const center = map.getCenter();
        const zoom = map.getZoom();

        slide.lat = center.lat;
        slide.lng = center.lng;
        slide.zoom = zoom;

        // Render Slide updates to label coordinates in editor
        renderStory();
        
        // Relocate marker to where user moved map
        const markerMatch = mapMarkers.find(me => me.id === activeSlideId);
        if (markerMatch) {
            markerMatch.marker.setLatLng([center.lat, center.lng]);
        }

        saveToLocalStorage();

        // Highlight confirmation
        const origText = captureViewBtn.innerHTML;
        captureViewBtn.innerHTML = '<i class="fa-solid fa-check"></i> Map Location Captured!';
        captureViewBtn.style.backgroundColor = 'var(--success-color)';
        setTimeout(() => {
            captureViewBtn.innerHTML = origText;
            captureViewBtn.style.backgroundColor = '';
        }, 1500);
    }
}

// --- Helper Functions ---
function clearMapMarkers() {
    mapMarkers.forEach(me => {
        map.removeLayer(me.marker);
    });
    mapMarkers = [];
}

function saveToLocalStorage() {
    localStorage.setItem('arcgis_story_data', JSON.stringify(storyData));
}

// Format basic paragraphs / linebreaks nicely
function formatMarkdown(text) {
    return text
        .split('\n\n')
        .map(para => `<p style="margin-bottom: 12px;">${para.replace(/\n/g, '<br>')}</p>`)
        .join('');
}

// --- Import & Export JSON ---
function exportStory() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(storyData, null, 4));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${storyData.title.toLowerCase().replace(/\s+/g, '_')}_storymap.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function handleImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedData = JSON.parse(e.target.result);
            if (importedData.title && Array.isArray(importedData.slides)) {
                storyData = importedData;
                activeSlideId = storyData.slides[0].id;
                renderStory();
                saveToLocalStorage();
                map.setView([storyData.slides[0].lat, storyData.slides[0].lng], storyData.slides[0].zoom);
                alert("StoryMap imported successfully!");
            } else {
                alert("Invalid StoryMap file format.");
            }
        } catch (err) {
            alert("Error reading file: " + err.message);
        }
    };
    reader.readAsText(file);
}

// Initialize on DOM load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
