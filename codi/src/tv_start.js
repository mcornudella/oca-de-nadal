/* ---------- start ---------- */
(async function start() {
  fit();
  try { await Promise.all([document.fonts.load('8px T'), document.fonts.load('20px J')]); } catch (e) {}
  buildBoard(); paintBoard();
  newSala();
  requestAnimationFrame(frame);
  if (MINIJOCS[QS.get('practica')]) setTimeout(() => practicar(QS.get('practica')), 600);
})();
// for the tests
window.__oca = { G, P, CONFIG, MINIJOCS, sala: () => SALA, get T() { return T; }, LLISTA, comencar, practicar, minijoc, setJug: j => { JUG = j; }, pouDesitjos, get JUG() { return JUG; }, resetQR: () => { QRC = null; } };
