"use strict";

const map = L.map("map", {
  zoomControl: false,
  zoomSnap: 0.1,
  minZoom: 1,
  maxZoom: 18,
  worldCopyJump: true,
}).fitBounds([[54.2, 35], [57.3, 40.3]], { padding: [16, 16] });
map.attributionControl.setPrefix("GMaster");

function showError(message) {
  const error = document.getElementById("error");
  error.textContent = message;
  error.hidden = false;
}

const tiles = L.tileLayer("https://tile2.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1", {
  attribution: '<a href="https://2gis.ru/">© 2ГИС</a>',
}).addTo(map);

tiles.on("load", () => {
  if (!map.getContainer().querySelector(".gmaster-tile-loaded")) {
    showError("Не удалось загрузить 2ГИС");
  }
});

function coordinate(value) {
  const match = value.match(/^(\d+)°(\d+)′\s*([сзюв])\./i);
  if (!match || Number(match[2]) >= 60) throw new Error(value);
  const degrees = Number(match[1]) + Number(match[2]) / 60;
  return /[юз]/i.test(match[3]) ? -degrees : degrees;
}

function parseStations(csv) {
  return csv.trim().split(/\r?\n/).slice(1).filter(line => line.trim()).map(line => {
    const [name, year, lat, lng, climate, change] = line.split(";").map(s => s.trim());
    if (!name || !year || !climate || !change) throw new Error(line);
    return { name, year, lat, lng, climate, change, position: [coordinate(lat), coordinate(lng)] };
  });
}

function stationCard(station) {
  const card = document.createElement("article");
  card.className = "city-popup";
  const title = document.createElement("h3");
  title.textContent = station.name;
  const table = document.createElement("table");
  card.append(title, table);

  function addRow(label, value) {
    const row = table.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = label;
    row.append(heading);
    row.insertCell().textContent = value;
  }
  addRow("Начало наблюдений", station.year + " г.");
  addRow("Широта", station.lat);
  addRow("Долгота", station.lng);
  addRow("Климат", station.climate);

  const summary = document.createElement("footer");
  const value = document.createElement("strong");
  value.textContent = station.change + " °C";
  summary.append("Среднее изменение температуры воздуха за 50 лет", value);
  card.append(summary);
  return card;
}

async function loadStations() {
  const response = await fetch("./data/Goroda.csv");
  if (!response.ok) throw new Error(response.statusText);
  const stations = parseStations(await response.text());
  if (!stations.length) throw new Error("Пустой список станций");

  const icon = L.divIcon({ className: "station", iconSize: [16, 16] });
  for (const station of stations) {
    const marker = L.marker(station.position, { icon, title: station.name }).addTo(map);
    marker.bindPopup(() => stationCard(station), {
      maxWidth: 310,
      autoPanPadding: [12, 12],
    });
    marker.on("popupopen", () => marker.getElement().classList.add("selected"));
    marker.on("popupclose", () => marker.getElement().classList.remove("selected"));
  }
}

loadStations().catch(error => {
  console.error(error);
  showError("Не удалось загрузить станции");
});
