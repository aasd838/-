self.APP_BUILD = "release-a9cf92b784155e699247";
self.APP_VERSION = "1.0.33";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
