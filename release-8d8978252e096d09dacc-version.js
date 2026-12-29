self.APP_BUILD = "release-8d8978252e096d09dacc";
self.APP_VERSION = "1.0.25";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
