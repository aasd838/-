self.APP_BUILD = "release-92b873fd049c0a73c7b5";
self.APP_VERSION = "1.0.32";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = `${self.APP_VERSION} · إصدار استرجاع`;
}
