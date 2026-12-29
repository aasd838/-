self.APP_BUILD = "release-b761f1f96af1636bf257";
self.APP_VERSION = "1.0.32";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = `${self.APP_VERSION} · إصدار استرجاع`;
}
