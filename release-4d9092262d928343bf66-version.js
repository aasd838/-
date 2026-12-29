self.APP_BUILD = "release-4d9092262d928343bf66";
self.APP_VERSION = "1.0.28";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
