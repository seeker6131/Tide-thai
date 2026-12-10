/* ================= start ================= */
async function wxBackground() {
  if (navigator.onLine === false) return;
  const loc = { lat: station.lat, lon: station.lon, label: stName(station) };
  if (wx && Date.now() - wx.t < 3 * 3600000 && distKm(wx, loc) < 3) return;
  try { const w = await seaFetch(loc); if (!wx || seaMode !== "me" || current !== "sea") { wx = w; store.set("wx", wx); } if (current === "tide") { heroWx(); drawWeek(new Date()); } } catch (e) {}
}
(function start() {
  let id = null;
  try { id = localStorage.getItem("station"); } catch (e) {}
  setStation(STATIONS.some(s => s.id === id) ? id : STATIONS[0].id);
  try { $("rp-name").value = localStorage.getItem("rpname") || ""; } catch (e) {}
  netUi(); installCheck(); markMode(mMode);
  const want = location.hash.slice(1);
  show(["sea", "marks", "squid", "log", "report"].includes(want) ? want : "tide");
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (current === "tide") drawTide(); });
  setTimeout(usersCount, 1500);
  setTimeout(wxBackground, 2500);
  if ("serviceWorker" in navigator && location.protocol === "https:" && !window.Capacitor)
    navigator.serviceWorker.register("sw.js").catch(() => {});
})();
