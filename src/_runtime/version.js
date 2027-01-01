self.APP_BUILD = "@@HABITS_BUILD@@";
self.APP_VERSION = "1.0.36";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) { aboutBuild.setAttribute('data-latin-digits', ''); aboutBuild.textContent = self.APP_VERSION; }
}

// paper identity preview 1.0.36
