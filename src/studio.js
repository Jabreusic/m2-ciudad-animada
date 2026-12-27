const expand = document.getElementById('expand');
function setExpanded(active) {
  document.body.classList.toggle('expanded', active);
  expand.setAttribute('aria-pressed', String(active));
  expand.title = active ? 'Volver al editor (Esc)' : 'Ampliar vista previa';
  expand.setAttribute('aria-label', expand.title);
}
expand.onclick = () => setExpanded(!document.body.classList.contains('expanded'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') setExpanded(false);
});
