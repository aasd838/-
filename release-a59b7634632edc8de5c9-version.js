self.APP_BUILD = "release-a59b7634632edc8de5c9";
self.APP_VERSION = "1.0.28";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
