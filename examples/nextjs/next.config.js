// Two settings that make builds reproducible, so route-impact only sees real changes:
// - a fixed build id (otherwise Next writes a random one into every page)
// - a pinned Turbopack root (otherwise Next may pick a parent folder with a lockfile,
//   and module ids then depend on where the project lives)
module.exports = {
  generateBuildId: async () => 'fixed',
  turbopack: { root: __dirname },
};
