self.APP_BUILD = "release-0d60976f4ab9840f2900";
self.APP_VERSION = "1.0.36";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) { aboutBuild.setAttribute('data-latin-digits', ''); aboutBuild.textContent = self.APP_VERSION; }
}

// paper identity preview 1.0.36
