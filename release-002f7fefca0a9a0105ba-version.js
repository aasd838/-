self.APP_BUILD = "release-002f7fefca0a9a0105ba";
self.APP_VERSION = "1.0.27";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
