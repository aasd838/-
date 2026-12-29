self.APP_BUILD = "release-62c393f959a3b7daa63e";
self.APP_VERSION = "1.0.29";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
