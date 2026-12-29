self.APP_BUILD = "release-ca4bcf3c03250900e23b";
self.APP_VERSION = "1.0.30";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
