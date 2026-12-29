self.APP_BUILD = "release-f503483421494e83bbd6";
self.APP_VERSION = "1.0.30";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
