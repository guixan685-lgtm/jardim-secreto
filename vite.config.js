const [repositoryOwner, repositoryName] = (process.env.GITHUB_REPOSITORY || '').split('/');
const isGitHubPages = process.env.GITHUB_ACTIONS === 'true' && repositoryName;
const isUserSite = repositoryName === `${repositoryOwner}.github.io`;

export default {
  base: isGitHubPages && !isUserSite ? `/${repositoryName}/` : '/',
  build: {
    rollupOptions: {
      input: isGitHubPages ? ['index.html'] : ['index.html', 'A-Little-Story-for-Mariana.html']
    }
  }
};
