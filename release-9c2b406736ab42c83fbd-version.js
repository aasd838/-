self.APP_BUILD = "release-9c2b406736ab42c83fbd";
self.APP_VERSION = "1.0.30";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
