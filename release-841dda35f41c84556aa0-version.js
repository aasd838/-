self.APP_BUILD = "release-841dda35f41c84556aa0";
self.APP_VERSION = "1.0.30";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
