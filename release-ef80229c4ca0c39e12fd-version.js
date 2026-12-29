self.APP_BUILD = "release-ef80229c4ca0c39e12fd";
self.APP_VERSION = "1.0.26";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
