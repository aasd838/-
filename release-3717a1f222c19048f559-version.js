self.APP_BUILD = "release-3717a1f222c19048f559";
self.APP_VERSION = "1.0.33";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}

// stage 4 build version 1.0.33
